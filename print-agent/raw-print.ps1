# Sends a file to a Windows printer through the spooler as RAW data (the driver does not render it).
param([Parameter(Mandatory)][string]$Printer, [Parameter(Mandatory)][string]$Path)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class RawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DocInfo { public string Name; public string Output; public string DataType; }
  [DllImport("winspool.drv", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool OpenPrinter(string name, out IntPtr handle, IntPtr defaults);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool ClosePrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true, CharSet = CharSet.Unicode)] static extern int StartDocPrinter(IntPtr handle, int level, [In] DocInfo info);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndDocPrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool StartPagePrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndPagePrinter(IntPtr handle);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool WritePrinter(IntPtr handle, byte[] data, int count, out int written);
  static void Check(bool ok) { if (!ok) throw new Win32Exception(Marshal.GetLastWin32Error()); }
  public static void Send(string printer, byte[] data) {
    IntPtr handle;
    Check(OpenPrinter(printer, out handle, IntPtr.Zero));
    try {
      var info = new DocInfo { Name = "LITTORA labels", DataType = "RAW" };
      Check(StartDocPrinter(handle, 1, info) != 0);
      try {
        Check(StartPagePrinter(handle));
        int written;
        Check(WritePrinter(handle, data, data.Length, out written));
        if (written != data.Length) throw new Exception("The printer accepted only part of the job");
        Check(EndPagePrinter(handle));
      } finally { EndDocPrinter(handle); }
    } finally { ClosePrinter(handle); }
  }
}
"@
try { [RawPrinter]::Send($Printer, [System.IO.File]::ReadAllBytes($Path)) }
catch { [Console]::Error.WriteLine($_.Exception.GetBaseException().Message); exit 1 }
