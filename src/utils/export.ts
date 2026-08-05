/**
 * Export utilities for downloading data in various formats.
 */

/**
 * Converts an array of data to a formatted JSON string and triggers a browser download.
 *
 * @param data - The array of objects to export
 * @param filename - The name of the file to download (without extension)
 */
export function exportToJSON(data: any[], filename: string): void {
  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
