using System;
using System.Diagnostics;
using System.IO;

namespace HospitalOSLauncher {
    static class Program {
        [STAThread]
        static void Main() {
            try {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string unpackedExe = Path.Combine(baseDir, "release", "win-unpacked", "HospitalOS.exe");
                
                if (File.Exists(unpackedExe)) {
                    ProcessStartInfo psi = new ProcessStartInfo {
                        FileName = unpackedExe,
                        WorkingDirectory = Path.GetDirectoryName(unpackedExe),
                        UseShellExecute = true
                    };
                    Process.Start(psi);
                    return;
                }

                string portableExe = Path.Combine(baseDir, "release", "HospitalOS-Portable-1.0.0.exe");
                if (File.Exists(portableExe)) {
                    ProcessStartInfo psi = new ProcessStartInfo {
                        FileName = portableExe,
                        WorkingDirectory = Path.GetDirectoryName(portableExe),
                        UseShellExecute = true
                    };
                    Process.Start(psi);
                }
            } catch {
                // Silent exit on error
            }
        }
    }
}
