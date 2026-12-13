using System;
using System.Globalization;
using System.IO;
using System.Threading.Tasks;
using System.Windows;
using Microsoft.Web.WebView2.Core;

namespace StatCalcPlusPlus;

/// <summary>
/// The StatCalc ++ window. Shows the page from wwwroot in WebView2 at https://statcalcplusplus.local, and nothing else.
/// The page does every calculation; this window only hosts it. Exports and the Data card arrive as blob downloads.
/// </summary>
public partial class MainWindow : Window
{
    private const string HostName = "statcalcplusplus.local";
    private const string PageFile = "statcalcplusplus.html";
    private const string StartPage = "https://" + HostName + "/" + PageFile;
    private const string DataFolderName = "StatCalcPlusPlus";

    public MainWindow()
    {
        InitializeComponent();
    }

    /// <summary>Shows the window and loads the page.</summary>
    public async void Start()
    {
        Show();
        await InitializeWebAsync();
    }

    private async Task InitializeWebAsync()
    {
        try
        {
            string dataFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), DataFolderName, "WebView2");
            string siteFolder = ResolveSiteFolder();

            var environment = await CoreWebView2Environment.CreateAsync(null, dataFolder);
            await Web.EnsureCoreWebView2Async(environment);

            CoreWebView2 core = Web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping(HostName, siteFolder, CoreWebView2HostResourceAccessKind.Allow);
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.NavigationStarting += OnNavigationStarting;
            core.NewWindowRequested += (_, args) => args.Handled = true;
            core.PermissionRequested += (_, args) => args.State = CoreWebView2PermissionState.Deny;
            // A fresh address whenever the page file changes, so an updated page never comes from the cache.
            string page = Path.Combine(siteFolder, PageFile);
            long stamp = File.Exists(page) ? File.GetLastWriteTimeUtc(page).Ticks : 0;
            core.Navigate(StartPage + "?v=" + stamp.ToString(CultureInfo.InvariantCulture));
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(this,
                "The Microsoft Edge WebView2 Runtime is not installed. Install the Evergreen runtime from Microsoft, then start this program again.",
                Title, MessageBoxButton.OK, MessageBoxImage.Error);
            Close();
        }
    }

    /// <summary>
    /// Running from the project's publish folder, the page is read from the project's own wwwroot,
    /// so saving an updated page there is all an update needs. Otherwise the copy beside the exe is used.
    /// </summary>
    private static string ResolveSiteFolder()
    {
        string own = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        string project = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "wwwroot"));
        return File.Exists(Path.Combine(project, PageFile)) ? project : own;
    }

    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        // The window only ever shows its own page. Blob addresses from the page are its file exports.
        if (!IsOwnUri(e.Uri) && !e.Uri.StartsWith("blob:https://" + HostName + "/", StringComparison.OrdinalIgnoreCase))
        {
            e.Cancel = true;
        }
    }

    private static bool IsOwnUri(string uri)
    {
        return uri.StartsWith("https://" + HostName + "/", StringComparison.OrdinalIgnoreCase);
    }
}
