/** Saves text as a file. The mark at the start makes Excel read accents correctly. */
export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the print window with a plain table, where people choose "Save as PDF". Keeps every accent. */
export function printTable(title: string, rows: string[][]) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.append(frame);
  const page = frame.contentDocument!;
  page.title = title;
  const style = page.createElement("style");
  style.textContent =
    "body{font:12px system-ui,sans-serif;color:#000}h1{font-size:18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#f3edff}tr{break-inside:avoid}";
  page.head.append(style);
  const heading = page.createElement("h1");
  heading.textContent = title;
  const table = page.createElement("table");
  const head = table.createTHead();
  const body = table.createTBody();
  rows.forEach((cells, i) => {
    const row = i === 0 ? head.insertRow() : body.insertRow();
    for (const text of cells) {
      // textContent, so a guest's name can never run as code.
      const cell = page.createElement(i === 0 ? "th" : "td");
      cell.textContent = text;
      row.append(cell);
    }
  });
  page.body.append(heading, table);
  const view = frame.contentWindow!;
  view.addEventListener("afterprint", () => frame.remove());
  view.focus();
  view.print();
}
