"use client";

import { DocumentDownload } from "iconsax-reactjs";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useWork } from "@/hooks/useWork";
import { formatShortTime } from "@/lib/dates";
import { downloadCsv, printTable } from "@/lib/download";
import { askedOf, exportFields, exportRows, toCsv, type ExportField } from "@/lib/workspace";
import type { Guest } from "@/types";
import { Modal, wideBrand } from "./ui";

type Props = { filtered: Guest[]; selected: Guest[]; onClose: () => void };

const row = "flex cursor-pointer items-center gap-2.5 leading-none font-light has-disabled:cursor-not-allowed has-disabled:text-[#8c8c8c]";
const heading = "float-left mb-4 w-full text-2xl leading-none font-medium";

export function ExportModal({ filtered, selected, onClose }: Props) {
  const { work, slug } = useWork();
  const name = useId();
  const [who, setWho] = useState<"all" | "filtered" | "selected">(selected.length ? "selected" : filtered.length < work.guests.length ? "filtered" : "all");
  const every = [...exportFields, ...askedOf(work).filter((asked) => !(exportFields as readonly string[]).includes(asked))];
  const [fields, setFields] = useState<ExportField[]>(every);
  const [format, setFormat] = useState<"csv" | "pdf">("csv");
  const groups = { all: work.guests, filtered, selected };
  const labels = { all: "All attendees", filtered: "Current filtered results", selected: "Selected attendees" };

  function save(event: FormEvent) {
    event.preventDefault();
    const rows = exportRows(work, groups[who], every.filter((field) => fields.includes(field)), formatShortTime);
    if (format === "csv") {
      downloadCsv(`${slug}-attendees.csv`, toCsv(rows));
      toast.success(`${groups[who].length.toLocaleString("en-NG")} attendees exported`);
      onClose();
    } else {
      onClose();
      printTable(`${work.event.title}: attendees`, rows);
    }
  }

  return (
    <Modal title="Export" intro="What would you like to export?" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-10">
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Attendees to export</legend>
          {(["all", "filtered", "selected"] as const).map((key) => (
            <label key={key} className={row}>
              <input type="radio" name={`${name}-who`} checked={who === key} disabled={groups[key].length === 0} onChange={() => setWho(key)} className="size-4 accent-brand" />
              {labels[key]} ({groups[key].length.toLocaleString("en-NG")})
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend className={heading}>Include</legend>
          <div className="clear-both flex flex-col gap-3">
            {every.map((field) => (
              <label key={field} className={row}>
                <input type="checkbox" checked={fields.includes(field)} onChange={(e) => setFields(e.target.checked ? [...fields, field] : fields.filter((other) => other !== field))} className="size-4 accent-brand" />
                {field}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className={heading}>Document Format</legend>
          <div className="clear-both flex flex-col gap-3">
            <label className={row}><input type="radio" name={`${name}-format`} checked={format === "csv"} onChange={() => setFormat("csv")} className="size-4 accent-brand" />CSV, for Excel or Google Sheets</label>
            <label className={row}><input type="radio" name={`${name}-format`} checked={format === "pdf"} onChange={() => setFormat("pdf")} className="size-4 accent-brand" />PDF, saved from the print window</label>
          </div>
        </fieldset>
        <button type="submit" disabled={!fields.length || !groups[who].length} className={`${wideBrand} disabled:cursor-not-allowed disabled:opacity-40`}><DocumentDownload size="1.25rem" /> Export</button>
      </form>
    </Modal>
  );
}
