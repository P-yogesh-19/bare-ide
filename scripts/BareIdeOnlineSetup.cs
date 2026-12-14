using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BareIdeOnlineSetup
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm());
        }
    }

    public class SetupForm : Form
    {
        private static readonly string[] BaseUrls = {
            "https://p-yogesh-19.github.io/bare-ide-web/downloads/",
            "https://raw.githubusercontent.com/P-yogesh-19/bare-ide/download/"
        };
        private const string ExpectedZipSha256 = "F8968A7B7A1DECDFF933F7059277F05C9AE10A4671BBEA30BED99DC36DA7EAFD";
        private static readonly string[] PartFiles = {
            "Bare-IDE-1.1.0-win.zip.part1",
            "Bare-IDE-1.1.0-win.zip.part2",
            "Bare-IDE-1.1.0-win.zip.part3"
        };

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
            Text = "Bare-IDE v1.1.0 Setup";
            ClientSize = new Size(480, 326);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            BackColor = ColorTranslator.FromHtml("#f1ecdf");
            ForeColor = ColorTranslator.FromHtml("#1f2a37");
            Font = new Font("Segoe UI", 9.5f);
            StartPosition = FormStartPosition.CenterScreen;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            var title = new Label
            {
                Text = "BARE-IDE  v1.1.0",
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
                Size = new Size(350, 24),
                BackColor = Color.White,
                ForeColor = ColorTranslator.FromHtml("#1f2a37")
            };

            browseBtn = new Button
            {
                Text = "Browse...",
                Location = new Point(378, 101),
                Size = new Size(82, 26),
                FlatStyle = FlatStyle.Flat
            };
            browseBtn.Click += (s, e) =>
            {
                using (var dlg = new FolderBrowserDialog())
                {
                    dlg.SelectedPath = pathBox.Text;
                    if (dlg.ShowDialog() == DialogResult.OK)
                    {
                        pathBox.Text = Path.Combine(dlg.SelectedPath, "Bare-IDE");
                    }
                }
            };

            desktopCheck = new CheckBox
            {
                Text = "Create Desktop shortcut",
                Checked = true,
                Location = new Point(20, 138),
                AutoSize = true
            };

            launchCheck = new CheckBox
            {
                Text = "Launch Bare-IDE after installation",
                Checked = true,
                Location = new Point(20, 162),
                AutoSize = true
            };

            wslCheck = new CheckBox
            {
                Text = "Setup WSL2 + ccache Fast Build (recommended for ESP32)",
                Checked = true,
                Location = new Point(20, 186),
                AutoSize = true
            };

            progressBar = new ProgressBar
            {
                Location = new Point(20, 222),
                Size = new Size(440, 18),
                Minimum = 0,
                Maximum = 100
            };

            statusLabel = new Label
            {
                Text = "Ready to download & install Bare-IDE v1.1.0.",
                ForeColor = ColorTranslator.FromHtml("#4b5563"),
                Location = new Point(20, 246),
                Size = new Size(440, 20)
            };

            installBtn = new Button
            {
                Text = "INSTALL BARE-IDE",
                Font = new Font("Consolas", 10f, FontStyle.Bold),
                BackColor = ColorTranslator.FromHtml("#b23a2e"),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Location = new Point(20, 274),
                Size = new Size(440, 34),
                Cursor = Cursors.Hand
            };
            installBtn.FlatAppearance.BorderSize = 0;
            installBtn.Click += async (s, e) => await RunInstall();

            Controls.AddRange(new Control[]
            {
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

                using (var client = new WebClient())
                using (var outStream = File.Create(tempZip))
                {
                    for (int i = 0; i < PartFiles.Length; i++)
                    {
                        string partName = PartFiles[i];
                        statusLabel.Text = string.Format("Downloading Bare-IDE package ({0}/{1})...", i + 1, PartFiles.Length);
                        byte[] data = null;
                        Exception lastEx = null;
                        foreach (string baseUrl in BaseUrls)
                        {
                            try
                            {
                                data = await client.DownloadDataTaskAsync(baseUrl + partName);
                                break;
                            }
                            catch (Exception ex)
                            {
                                lastEx = ex;
                            }
                        }
                        if (data == null) throw (lastEx ?? new Exception("Failed to download " + partName));
                        await outStream.WriteAsync(data, 0, data.Length);
                        progressBar.Value = 15 + (i + 1) * 15;
                    }
                }

                statusLabel.Text = "Verifying package integrity (SHA-256)...";
                await Task.Run(() =>
                {
                    using (var sha = SHA256.Create())
                    using (var fs = File.OpenRead(tempZip))
                    {
                        byte[] hash = sha.ComputeHash(fs);
                        string actual = BitConverter.ToString(hash).Replace("-", "");
                        if (!string.Equals(actual, ExpectedZipSha256, StringComparison.OrdinalIgnoreCase))
                        {
                            throw new Exception("Checksum mismatch: " + actual);
                        }
                    }
                });
                progressBar.Value = 65;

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

                            if (count % 40 == 0 || count == total)
                            {
                                int pct = 65 + (int)(30.0 * count / total);
                                BeginInvoke((Action)(() => { progressBar.Value = Math.Min(95, pct); }));
                            }
                        }
                    }
                });

                string exePath = Path.Combine(targetDir, "Bare-IDE.exe");
                if (createDesktop)
                {
                    statusLabel.Text = "Creating Desktop shortcut...";
                    CreateShortcut(
                        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Bare-IDE.lnk"),
                        exePath, targetDir
                    );
                }

                string wslCmd = Path.Combine(targetDir, "Setup-WSL2-FastBuild.cmd");
                File.WriteAllText(wslCmd,
                    "@echo off\r\n" +
                    "echo === Bare-IDE WSL2 + ccache Fast Build Setup ===\r\n" +
                    "wsl -l -q >nul 2>&1\r\n" +
                    "if errorlevel 1 (\r\n" +
                    "  echo Installing Windows Subsystem for Linux ^(WSL2 + Ubuntu^)...\r\n" +
                    "  wsl --install\r\n" +
                    "  echo After rebooting, run Setup-WSL2-FastBuild.cmd again to finish installing arduino-cli and ccache.\r\n" +
                    "  pause\r\n" +
                    "  exit /b\r\n" +
                    ")\r\n" +
                    "wsl bash -lc \"tr -d '\\r' < \\\"$(wslpath -u '" + Path.Combine(targetDir, "resources", "setup-wsl.sh") + "')\\\" | bash\"\r\n" +
                    "pause\r\n"
                );

                progressBar.Value = 100;
                statusLabel.Text = "Bare-IDE v1.1.0 installed successfully!";

                if (setupWsl)
                {
                    Process.Start(new ProcessStartInfo(wslCmd) { WorkingDirectory = targetDir, UseShellExecute = true });
                }

                if (launchAfter && File.Exists(exePath))
                {
                    Process.Start(new ProcessStartInfo(exePath) { WorkingDirectory = targetDir, UseShellExecute = true });
                }

                MessageBox.Show("Bare-IDE v1.1.0 has been installed to:\n" + targetDir, "Installation Complete", MessageBoxButtons.OK, MessageBoxIcon.Information);
                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show("Installation failed:\n" + ex.Message, "Bare-IDE Setup Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                installBtn.Enabled = true;
                browseBtn.Enabled = true;
                pathBox.Enabled = true;
            }
            finally
            {
                try { if (File.Exists(tempZip)) File.Delete(tempZip); } catch { }
            }
        }

        private static void CreateShortcut(string lnkPath, string targetPath, string workDir)
        {
            string ps = string.Format(
                "$s=(New-Object -COM WScript.Shell).CreateShortcut('{0}');$s.TargetPath='{1}';$s.WorkingDirectory='{2}';$s.IconLocation='{1},0';$s.Save()",
                lnkPath.Replace("'", "''"), targetPath.Replace("'", "''"), workDir.Replace("'", "''")
            );
            var psi = new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -Command \"" + ps + "\"")
            {
                CreateNoWindow = true,
                UseShellExecute = false
            };
            using (var p = Process.Start(psi)) { if (p != null) p.WaitForExit(5000); }
        }
    }
}
