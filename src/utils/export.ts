/**
 * Utility to export an array of objects as a CSV file download.
 */

export function exportToCSV(data: any[], filename: string): void {
  if (!data || data.length === 0) {
    return;
  }

  const headers = Object.keys(data[0]);

  const escapeField = (value: any): string => {
    if (value === null || value === undefined) {
      return "";
    }

    const stringValue = String(value);

    if (
      stringValue.includes(",") ||
      stringValue.includes('"') ||
      stringValue.includes("\n") ||
      stringValue.includes("\r")
    ) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }

    return stringValue;
  };

  const headerLine = headers.map(escapeField).join(",");
  const dataLines = data.map((row) =>
    headers.map((header) => escapeField(row[header])).join(",")
  );

  const csvContent = [headerLine, ...dataLines].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
