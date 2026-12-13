using System.Windows;
using StatCalcPlusPlus.Shell;

namespace StatCalcPlusPlus;

/// <summary>Host entry for StatCalc ++. Owns the single instance gate and the window.</summary>
public partial class App : Application
{
    /// <summary>The name of the single instance gate, so StatCalc ++ never shares it with another program.</summary>
    public const string AppName = "StatCalcPlusPlus";

    private SingleInstanceGate? _gate;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        _gate = new SingleInstanceGate(AppName);
        if (!_gate.IsFirst)
        {
            // Already running: ask the first copy to come forward, then leave.
            _gate.SignalFirst();
            _gate.Dispose();
            Shutdown();
            return;
        }

        var window = new MainWindow();
        MainWindow = window;
        _gate.ShowRequested += (_, _) => Dispatcher.Invoke(() =>
        {
            if (window.WindowState == WindowState.Minimized)
            {
                window.WindowState = WindowState.Normal;
            }
            window.Activate();
        });
        window.Start();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _gate?.Dispose();
        base.OnExit(e);
    }
}
