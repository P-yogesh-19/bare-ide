using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

namespace BareIdeSetup
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm());
        }
    }

    public class SetupForm : Form
    {
        private TextBox pathBox;
        private Button browseBtn;
        private Button installBtn;
        private CheckBox desktopCheck;
        private CheckBox launchCheck;
        private CheckBox wslCheck;
        private ProgressBar progressBar;
        private Label statusLabel;

        public SetupForm()
        {
            Text = "Bare-IDE v1.0.0 Setup";
            ClientSize = new Size(480, 320);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            BackColor = ColorTranslator.FromHtml("#f1ecdf");
            ForeColor = ColorTranslator.FromHtml("#1f2a37");
            Font = new Font("Segoe UI", 9.5f);
            StartPosition = FormStartPosition.CenterScreen;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            var title = new Label
            {
                Text = "BARE-IDE  v1.0.0",
                Font = new Font("Consolas", 14f, FontStyle.Bold),
                Location = new Point(20, 18),
                AutoSize = true
            };

            var subtitle = new Label
            {
                Text = "Drawing Sheet IDE for ESP32 & Arduino (Windows 64-bit)",
                ForeColor = ColorTranslator.FromHtml("#4b5563"),
                Location = new Point(20, 46),
                AutoSize = true
            };

            var dirLabel = new Label
            {
                Text = "INSTALL LOCATION",
                Font = new Font("Consolas", 8.5f, FontStyle.Bold),
                ForeColor = ColorTranslator.FromHtml("#4b5563"),
                Location = new Point(20, 82),
                AutoSize = true
            };

            string defaultDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Programs",
                "Bare-IDE"
            );

            pathBox = new TextBox
            {
                Text = defaultDir,
                Location = new Point(20, 102),
                Size = new Size(345, 26),
                BackColor = ColorTranslator.FromHtml("#f7f3e8"),
                ForeColor = ColorTranslator.FromHtml("#1f2a37"),
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 9f)
            };

            browseBtn = new Button
            {
                Text = "Browse...",
                Location = new Point(373, 101),
                Size = new Size(87, 26),
                FlatStyle = FlatStyle.Flat,
                BackColor = ColorTranslator.FromHtml("#e8e2d2"),
                ForeColor = ColorTranslator.FromHtml("#1f2a37")
            };
            browseBtn.FlatAppearance.BorderColor = ColorTranslator.FromHtml("#b9b2a0");
            browseBtn.Click += (s, e) =>
            {
                using (var dlg = new FolderBrowserDialog { SelectedPath = pathBox.Text })
                {
                    if (dlg.ShowDialog() == DialogResult.OK)
                    {
                        pathBox.Text = dlg.SelectedPath;
                    }
                }
            };

            desktopCheck = new CheckBox
            {
                Text = "Create Desktop shortcut",
                Checked = true,
                Location = new Point(20, 142),
                AutoSize = true
            };

            launchCheck = new CheckBox
            {
                Text = "Launch Bare-IDE after installation",
                Checked = true,
                Location = new Point(210, 142),
                AutoSize = true
            };

            wslCheck = new CheckBox
            {
                Text = "Setup WSL2 + ccache Fast Build (requires Windows WSL2 && internet)",
                Checked = true,
                Location = new Point(20, 168),
                AutoSize = true
            };

            progressBar = new ProgressBar
            {
                Location = new Point(20, 202),
                Size = new Size(440, 18),
                Minimum = 0,
                Maximum = 100
            };

            statusLabel = new Label
            {
                Text = "Ready to install.",
                ForeColor = ColorTranslator.FromHtml("#4b5563"),
                Location = new Point(20, 228),
                Size = new Size(440, 20),
                Font = new Font("Consolas", 8.5f)
            };

            installBtn = new Button
            {
                Text = "INSTALL BARE-IDE",
                Location = new Point(290, 260),
                Size = new Size(170, 34),
                FlatStyle = FlatStyle.Flat,
                BackColor = ColorTranslator.FromHtml("#b23a2e"),
                ForeColor = ColorTranslator.FromHtml("#f7f3e8"),
                Font = new Font("Consolas", 9.5f, FontStyle.Bold)
            };
            installBtn.FlatAppearance.BorderColor = ColorTranslator.FromHtml("#b23a2e");
            installBtn.Click += async (s, e) => await RunInstall();

            Controls.AddRange(new Control[] {
                title, subtitle, dirLabel, pathBox, browseBtn,
                desktopCheck, launchCheck, wslCheck, progressBar, statusLabel, installBtn
            });
        }

        private async Task RunInstall()
        {
            string targetDir = pathBox.Text.Trim();
            if (string.IsNullOrEmpty(targetDir))
            {
                MessageBox.Show("Please choose an install directory.", "Bare-IDE Setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            installBtn.Enabled = false;
            browseBtn.Enabled = false;
            pathBox.Enabled = false;
            bool createDesktop = desktopCheck.Checked;
            bool launchAfter = launchCheck.Checked;
            bool setupWsl = wslCheck.Checked;

            string tempZip = Path.Combine(Path.GetTempPath(), "BareIdeSetup_" + Process.GetCurrentProcess().Id + ".zip");
            try
            {
                statusLabel.Text = "Closing any running Bare-IDE instance...";
                await Task.Run(() =>
                {
                    foreach (var p in Process.GetProcessesByName("Bare-IDE"))
                    {
                        try { p.Kill(); p.WaitForExit(3000); } catch { }
                    }
                });

                statusLabel.Text = "Preparing installation package...";
                progressBar.Value = 10;
                await Task.Run(() =>
                {
                    using (var res = Assembly.GetExecutingAssembly().GetManifestResourceStream("BareIdePayload.zip"))
                    using (var fs = File.Create(tempZip))
                    {
                        if (res == null) throw new Exception("Embedded payload missing.");
                        res.CopyTo(fs);
                    }
                });

                Directory.CreateDirectory(targetDir);

                statusLabel.Text = "Extracting Bare-IDE files...";
                await Task.Run(() =>
                {
                    using (var archive = ZipFile.OpenRead(tempZip))
                    {
                        int total = Math.Max(1, archive.Entries.Count);
                        int count = 0;
                        string fullRoot = Path.GetFullPath(targetDir);
                        if (!fullRoot.EndsWith(Path.DirectorySeparatorChar.ToString()))
                            fullRoot += Path.DirectorySeparatorChar;

                        foreach (var entry in archive.Entries)
                        {
                            count++;
                            string destPath = Path.GetFullPath(Path.Combine(targetDir, entry.FullName));
                            if (!destPath.StartsWith(fullRoot, StringComparison.OrdinalIgnoreCase))
                                continue;

                            if (string.IsNullOrEmpty(entry.Name))
                            {
                                Directory.CreateDirectory(destPath);
                            }
                            else
                            {
                                Directory.CreateDirectory(Path.GetDirectoryName(destPath));
                                entry.ExtractToFile(destPath, true);
                            }

                            if (count % 50 == 0 || count == total)
                            {
                                int pct = 10 + (int)(80.0 * count / total);
                                BeginInvoke(new Action(() =>
                                {
                                    progressBar.Value = Math.Min(90, pct);
                                    statusLabel.Text = string.Format("Extracting files ({0}/{1})...", count, total);
                                }));
                            }
                        }
                    }
                });

                statusLabel.Text = "Creating shortcuts and uninstaller...";
                progressBar.Value = 95;

                string exePath = Path.Combine(targetDir, "Bare-IDE.exe");
                if (!File.Exists(exePath))
                    throw new Exception("Bare-IDE.exe was not found after extraction.");

                string startMenuDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.Programs),
                    "Bare-IDE.lnk"
                );
                CreateShortcut(startMenuDir, exePath, targetDir);

                if (createDesktop)
                {
                    string desktopLnk = Path.Combine(
                        Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                        "Bare-IDE.lnk"
                    );
                    CreateShortcut(desktopLnk, exePath, targetDir);
                }

                string uninstallCmd = Path.Combine(targetDir, "Uninstall-Bare-IDE.cmd");
                File.WriteAllText(uninstallCmd,
                    "@echo off\r\n" +
                    "taskkill /IM Bare-IDE.exe /F >nul 2>&1\r\n" +
                    "del /f /q \"%USERPROFILE%\\Desktop\\Bare-IDE.lnk\" >nul 2>&1\r\n" +
                    "del /f /q \"%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Bare-IDE.lnk\" >nul 2>&1\r\n" +
                    "reg delete \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Bare-IDE\" /f >nul 2>&1\r\n" +
                    "start \"\" /b cmd /c \"timeout /t 2 >nul & rmdir /s /q \\\"" + targetDir + "\\\"\"\r\n"
                );

                using (var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Bare-IDE"))
                {
                    if (key != null)
                    {
                        key.SetValue("DisplayName", "Bare-IDE 1.0.0");
                        key.SetValue("DisplayVersion", "1.0.0");
                        key.SetValue("Publisher", "Bare-IDE");
                        key.SetValue("InstallLocation", targetDir);
                        key.SetValue("DisplayIcon", exePath + ",0");
                        key.SetValue("UninstallString", "\"" + uninstallCmd + "\"");
                        key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                        key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                    }
                }

                string wslCmd = Path.Combine(targetDir, "Setup-WSL2-FastBuild.cmd");
                File.WriteAllText(wslCmd,
                    "@echo off\r\n" +
                    "echo === Bare-IDE WSL2 + ccache Fast Build Setup ===\r\n" +
                    "wsl -l -q >nul 2>&1\r\n" +
                    "if errorlevel 1 (\r\n" +
                    "  echo Installing Windows Subsystem for Linux ^(WSL2 + Ubuntu^)...\r\n" +
                    "  wsl --install\r\n" +
                    "  echo After rebooting, run this script again to install ccache and ESP32 core.\r\n" +
                    "  pause\r\n" +
                    "  exit /b\r\n" +
                    ")\r\n" +
                    "wsl bash -lc \"tr -d '\\r' < \\\"$(wslpath -u '" + Path.Combine(targetDir, "resources", "setup-wsl.sh") + "')\\\" | bash\"\r\n" +
                    "pause\r\n"
                );

                progressBar.Value = 100;
                statusLabel.Text = "Bare-IDE v1.0.0 installed successfully!";

                if (setupWsl)
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = wslCmd,
                        WorkingDirectory = targetDir,
                        UseShellExecute = true
                    });
                }

                if (launchAfter)
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = exePath,
                        WorkingDirectory = targetDir,
                        UseShellExecute = true
                    });
                }
                else
                {
                    MessageBox.Show("Bare-IDE v1.0.0 has been installed successfully.", "Bare-IDE Setup", MessageBoxButtons.OK, MessageBoxIcon.Information);
                }

                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show("Installation failed:\n" + ex.Message, "Bare-IDE Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
                installBtn.Enabled = true;
                browseBtn.Enabled = true;
                pathBox.Enabled = true;
            }
            finally
            {
                try { if (File.Exists(tempZip)) File.Delete(tempZip); } catch { }
            }
        }

        private static void CreateShortcut(string shortcutPath, string targetPath, string workingDir)
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            dynamic shell = Activator.CreateInstance(shellType);
            dynamic shortcut = shell.CreateShortcut(shortcutPath);
            shortcut.TargetPath = targetPath;
            shortcut.WorkingDirectory = workingDir;
            shortcut.IconLocation = targetPath + ",0";
            shortcut.Description = "Bare-IDE v1.0.0";
            shortcut.Save();
        }
    }
}
