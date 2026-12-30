using System;
using System.ComponentModel;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr LoadLibrary(string path);

    [STAThread]
    private static void Main(string[] argv)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool check = Array.IndexOf(argv, "--self-check") >= 0;
        if (check) Environment.ExitCode = 10;
        bool firstInstance;
        using (var instance = new Mutex(true, check ? null : @"Local\BG3VTT.Desktop", out firstInstance))
        {
            if (!firstInstance)
            {
                MessageBox.Show("BG3VTT 桌面版已打开。", "BG3VTT");
                return;
            }
            try
            {
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "BG3VTT");
                var payload = InstallPayload(data);
                AppDomain.CurrentDomain.AssemblyResolve += (sender, args) =>
                {
                    var name = new AssemblyName(args.Name).Name;
                    if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
                    return Assembly.LoadFrom(Path.Combine(payload, name + ".dll"));
                };
                if (LoadLibrary(Path.Combine(payload, "WebView2Loader.dll")) == IntPtr.Zero)
                    throw new Win32Exception(Marshal.GetLastWin32Error());
                Application.Run(new DesktopWindow(Path.Combine(payload, "www"), check ? Path.Combine(Path.GetTempPath(), "bg3vtt-check-" + Guid.NewGuid().ToString("N")) : Path.Combine(data, "Profile"), check));
            }
            catch (Exception error)
            {
                if (check) return;
                MessageBox.Show(error.Message, "BG3VTT 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }

    private static string InstallPayload(string data)
    {
        var cache = Path.Combine(data, "App");
        Directory.CreateDirectory(cache);
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("BG3VTT.Payload"))
        using (var hash = SHA256.Create())
        {
            var fingerprint = BitConverter.ToString(hash.ComputeHash(stream)).Replace("-", "").Substring(0, 24);
            var destination = Path.Combine(cache, fingerprint);
            if (Directory.Exists(destination)) return destination;
            var staging = Path.Combine(cache, Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                stream.Position = 0;
                using (var zip = new ZipArchive(stream, ZipArchiveMode.Read)) zip.ExtractToDirectory(staging);
                Directory.Move(staging, destination);
            }
            finally
            {
                if (Directory.Exists(staging)) Directory.Delete(staging, true);
            }
            return destination;
        }
    }
}

internal sealed class DesktopWindow : Form
{
    private const string Host = "bg3vtt.example";
    private const string Home = "https://" + Host + "/desktop/index.html";
    private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 8 * 1024 * 1024 };
    private Process relay;
    private StreamWriter relayInput;

    public DesktopWindow(string content, string profile, bool check)
    {
        if (check) { ShowInTaskbar = false; Opacity = 0; }
        Text = "BG3VTT · 战术桌";
        using (var graphics = Graphics.FromHwnd(IntPtr.Zero))
        {
            var scale = graphics.DpiX / 96f;
            ClientSize = new Size((int)(1280 * scale), (int)(760 * scale));
            MinimumSize = new Size((int)(760 * scale), (int)(480 * scale));
        }
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(18, 18, 22);
        Shown += async (sender, args) =>
        {
            try
            {
                var web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor };
                Controls.Add(web);
                var environment = await CoreWebView2Environment.CreateAsync(null, profile);
                await web.EnsureCoreWebView2Async(environment);
                var browser = web.CoreWebView2;
                browser.Settings.AreHostObjectsAllowed = false;
                browser.Settings.IsWebMessageEnabled = true;
                browser.Settings.AreDefaultContextMenusEnabled = false;
                browser.Settings.AreDevToolsEnabled = false;
                browser.SetVirtualHostNameToFolderMapping(Host, content, CoreWebView2HostResourceAccessKind.Deny);
                browser.NavigationStarting += (source, navigation) =>
                {
                    navigation.Cancel = navigation.Uri != Home;
                    if (!navigation.Cancel) StopRelay();
                };
                browser.FrameNavigationStarting += (source, navigation) => navigation.Cancel = !IsAppUrl(navigation.Uri);
                browser.NewWindowRequested += (source, request) => request.Handled = true;
                browser.WebMessageReceived += (source, message) =>
                {
                    if (message.Source != Home) return;
                    try
                    {
                        var payload = json.Deserialize<Dictionary<string, object>>(message.WebMessageAsJson);
                        object type, value;
                        int port;
                        if (!payload.TryGetValue("type", out type)) return;
                        switch (type as string)
                        {
                            case "start":
                                if (payload.TryGetValue("port", out value) && int.TryParse(Convert.ToString(value), out port) && port >= 1024 && port <= 65535)
                                    StartRelay(browser, content, port);
                                else Post(browser, "{\"type\":\"failed\",\"code\":\"PORT\"}");
                                break;
                            case "stop":
                                StopRelay();
                                Post(browser, "{\"type\":\"stopped\"}");
                                break;
                            case "cloud":
                            case "packet":
                                if (relayInput != null) relayInput.WriteLine(message.WebMessageAsJson);
                                break;
                        }
                    }
                    catch (Exception)
                    {
                        StopRelay();
                        Post(browser, "{\"type\":\"failed\",\"code\":\"HOST\"}");
                    }
                };
                FormClosed += (source, argsClosed) => StopRelay();
                if (check) await browser.AddScriptToExecuteOnDocumentCreatedAsync("window.bg3vttIsolatedCheck=true");
                browser.Navigate(Home);
                if (check)
                {
                    for (int i = 0; i < 4; i++)
                    {
                        Environment.ExitCode = 20 + i;
                        bool ready = false;
                        for (int j = 0; j < 150 && !ready; j++)
                        {
                            await System.Threading.Tasks.Task.Delay(200);
                            ready = await browser.ExecuteScriptAsync("window.bg3vttDesktop?.check(" + i + ")") == "true";
                        }
                        if (!ready) { Close(); return; }
                    }
                    Environment.ExitCode = 0;
                    Close();
                }
            }
            catch (WebView2RuntimeNotFoundException)
            {
                if (!check) MessageBox.Show(this, "请安装 Microsoft Edge WebView2 Runtime，然后重新打开 BG3VTT。", Text);
                Close();
            }
            catch (Exception error)
            {
                if (!check) MessageBox.Show(this, error.Message, "BG3VTT 启动失败");
                Close();
            }
        };
    }

    private static void Post(CoreWebView2 browser, string message)
    {
        if (browser.Source == Home) browser.PostWebMessageAsJson(message);
    }

    private void StartRelay(CoreWebView2 browser, string content, int port)
    {
        StopRelay();
        var script = Path.Combine(content, "desktop", "relay.cjs");
        var info = new ProcessStartInfo(Path.Combine(Path.GetDirectoryName(content), "node.exe"), "\"" + script + "\" " + port)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = content,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            StandardOutputEncoding = Encoding.UTF8
        };
        info.EnvironmentVariables.Remove("NODE_OPTIONS");
        info.EnvironmentVariables.Remove("NODE_PATH");
        var process = new Process { StartInfo = info, EnableRaisingEvents = true };
        process.OutputDataReceived += (source, line) =>
        {
            if (line.Data == null || IsDisposed || !IsHandleCreated) return;
            BeginInvoke((Action)(() => { if (relay == process) Post(browser, line.Data); }));
        };
        process.Exited += (source, args) =>
        {
            if (IsDisposed || !IsHandleCreated) return;
            BeginInvoke((Action)(() =>
            {
                if (relay != process) return;
                StopRelay();
                Post(browser, "{\"type\":\"stopped\"}");
            }));
        };
        relay = process;
        process.Start();
        relayInput = new StreamWriter(process.StandardInput.BaseStream, new UTF8Encoding(false)) { AutoFlush = true };
        process.BeginOutputReadLine();
    }

    private void StopRelay()
    {
        var process = relay;
        var input = relayInput;
        relay = null;
        relayInput = null;
        if (process == null) return;
        try { if (input != null) input.Dispose(); }
        catch (IOException) { }
        finally
        {
            try { if (!process.WaitForExit(400)) process.Kill(); }
            catch (InvalidOperationException) { }
            finally { process.Dispose(); }
        }
    }

    private static bool IsAppUrl(string value)
    {
        Uri url;
        return Uri.TryCreate(value, UriKind.Absolute, out url) && url.Scheme == "https" && url.Host == Host && url.IsDefaultPort;
    }
}
