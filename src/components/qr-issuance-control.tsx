"use client";

import {
  useEffect,
  useRef,
  useState
} from "react";

import { useRouter } from "next/navigation";

import {
  Printer,
  QrCode,
  AlertCircle
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  recordQrIssue,
  type QrIssue
} from "@/app/dashboard/assets/[id]/sticker/actions";

type Props = {

  assetId: number;
  assetCode: string;
  assetName: string;

  details: {
    category: string | null;
    description: string | null;
    brand: string | null;
    model: string | null;
    serialNumber: string | null;
  };
  total: number;
  history: QrIssue[];

};

export function QrIssuanceControl({
  assetId,
  assetCode,
  assetName,
  details,
  total,
  history
}: Props) {

  const router = useRouter();

  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const locked = useRef(false);

  const [localHistory, setLocalHistory] =
    useState<QrIssue[]>([]);

  const [ticket, setTicket] = useState<{
    qrDataUrl: string;
    issue: QrIssue;
  } | null>(null);

  const [imageReady, setImageReady] =
    useState(false);

  const merged = new Map<number, QrIssue>();

  for (const item of history) {
    merged.set(item.copy_no, item);
  }

  for (const item of localHistory) {
    merged.set(item.copy_no, item);
  }

  const rows = Array.from(merged.values())
    .sort((a, b) => b.copy_no - a.copy_no);

  const count = Math.max(
    total,
    rows[0]?.copy_no ?? 0
  );

  const isReprint = count > 0;


  // Remove the printable QR after printing.

  useEffect(() => {

    function finishPrinting() {
      setTicket(null);
      setImageReady(false);
    }

    window.addEventListener(
      "afterprint",
      finishPrinting
    );

    return () => {

      window.removeEventListener(
        "afterprint",
        finishPrinting
      );

    };

  }, []);


  async function generate() {

    if (locked.current || ticket) return;

    setError("");

    if (
      isReprint &&
      reason.trim().length < 10
    ) {

      setError(
        "Please provide a reprint reason of at least 10 characters."
      );

      return;

    }

    locked.current = true;
    setPending(true);

    try {

      const result = await recordQrIssue(
        assetId,
        reason
      );

      if ("error" in result) {

        setError(result.error);
        router.refresh();
        return;

      }

      setLocalHistory(previous => [
        result.issue,
        ...previous
      ]);

      setImageReady(false);
      setTicket(result);
      setReason("");

      router.refresh();

    } catch {

      setError(
        "Unable to generate the QR sticker. Please try again."
      );

      router.refresh();

    } finally {

      locked.current = false;
      setPending(false);

    }

  }


  function printSticker() {

    if (!ticket || !imageReady) return;

    try {

      window.print();

    } finally {

      setTicket(null);
      setImageReady(false);

    }

  }


  return (

    <div className="min-w-0 space-y-5">

      <div className="space-y-4 rounded-lg border p-4 print:hidden">

        <div className="flex items-center gap-3">

          <QrCode className="h-8 w-8 shrink-0" />

          <div className="min-w-0">

            <h2 className="font-semibold">
              QR Issuance Control
            </h2>

            <p className="break-words text-sm text-muted-foreground">
              {assetCode} - {assetName}
            </p>

          </div>

        </div>


        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

          <div className="rounded-md border bg-muted/30 p-3">

            <p className="text-xs text-muted-foreground">
              Total QR Issuances
            </p>

            <p className="text-2xl font-bold">
              {count}
            </p>

          </div>

          <div className="rounded-md border bg-muted/30 p-3">

            <p className="text-xs text-muted-foreground">
              Copies Per Request
            </p>

            <p className="text-2xl font-bold">
              1
            </p>

          </div>

        </div>


        {!ticket && (

          <>

            {isReprint ? (

              <div className="space-y-2">

                <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3">

                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />

                  <p className="text-sm">

                    A QR sticker has already been issued
                    for this asset. An explanation is
                    required to generate another copy.

                  </p>

                </div>

                <Label htmlFor="qr-reason">
                  Reason for QR Reprint *
                </Label>

                <Textarea
                  id="qr-reason"
                  value={reason}
                  maxLength={500}
                  rows={4}
                  disabled={pending}
                  aria-invalid={!!error}
                  placeholder="Explain why a replacement QR sticker is needed..."
                  onChange={e => {
                    setReason(e.target.value);
                    setError("");
                  }}
                />

                <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">

                  <span>Minimum 10 characters.</span>

                  <span>{reason.length}/500</span>

                </div>

              </div>

            ) : (

              <p className="text-sm text-muted-foreground">

                No recorded QR issuance yet.
                Generate the first official sticker.

              </p>

            )}


            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={
                pending ||
                (isReprint &&
                 reason.trim().length < 10)
              }
              onClick={generate}
            >

              <QrCode className="h-4 w-4" />

              {pending
                ? "Generating..."
                : isReprint
                  ? "Generate Replacement QR"
                  : "Generate First QR Sticker"}

            </Button>

          </>

        )}


        {ticket && (

          <div className="space-y-3">

            <p className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">

              QR copy #{ticket.issue.copy_no} has
              been recorded successfully.

            </p>

            <div className="flex flex-wrap gap-2">

              <Button
                type="button"
                disabled={!imageReady}
                onClick={printSticker}
              >

                <Printer className="h-4 w-4" />
                Print One Sticker

              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setTicket(null);
                  setImageReady(false);
                }}
              >

                Close Sticker

              </Button>

            </div>

            <p className="text-xs text-muted-foreground">

              Select only one copy in your printer
              settings. Closing or cancelling the
              print dialog does not erase the issuance
              record.

            </p>

          </div>

        )}


        {error && (

          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          >

            {error}

          </p>

        )}

      </div>


      {/* ONLY ONE AUTHORIZED PRINTABLE STICKER */}

      {ticket && (

        <div className="space-y-2">

          <p className="text-sm font-medium print:hidden">
            Authorized Sticker Preview
          </p>

          
          <div
            className="w-[4in] max-w-full overflow-hidden border border-black bg-white p-3 font-sans text-black print:break-inside-avoid"
          >

            {/* GOVERNMENT HEADER */}

            <div className="border-b border-black pb-2 text-center">

              <p className="text-[8px] uppercase">
                Republic of the Philippines
              </p>

              <p className="text-[12px] font-bold">
                MUNICIPALITY OF VILLANUEVA
              </p>

              <p className="text-[10px] font-semibold">
                GENERAL SERVICES OFFICE
              </p>

              <p className="mt-1 text-[9px] font-medium">
                PROPERTY ASSET IDENTIFICATION TAG
              </p>

            </div>


            {/* QR CODE AND ASSET NAME */}

            <div className="flex items-center gap-3 border-b border-black py-3">

              <img
                src={ticket.qrDataUrl}
                alt="Authorized asset QR code"
                onLoad={() => setImageReady(true)}
                className="h-[1.05in] w-[1.05in] shrink-0 object-contain"
              />

              <div className="min-w-0 flex-1">

                <p className="text-[8px] uppercase">
                  Property / Asset Code
                </p>

                <p className="break-words text-[16px] font-bold leading-tight">
                  {assetCode}
                </p>

                <p className="mt-1 break-words text-[12px] font-semibold uppercase">
                  {assetName}
                </p>

              </div>

            </div>


            {/* SELECTED ASSET DETAILS */}

            <table className="w-full table-fixed border-collapse text-[10px]">

              <tbody>

                {[
                  ["Category", details.category],
                  ["Description", details.description],
                  ["Brand", details.brand],
                  ["Model", details.model],
                  ["Serial Number", details.serialNumber]
                ].map(([label, value]) => (

                  <tr key={label} className="border-b border-black/30">

                    <td className="w-[35%] py-1.5 pr-2 align-top font-semibold">
                      {label}
                    </td>

                    <td className="whitespace-pre-wrap break-words py-1.5 align-top">
                      {value?.trim() || "N/A"}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>


            {/* COPY NUMBER */}

            <div className="flex justify-between gap-2 py-2 text-[9px]">

              <span>
                Copy #{ticket.issue.copy_no}
                {" - "}
                {ticket.issue.copy_no === 1
                  ? "Original"
                  : "Replacement"}
              </span>

              <span className="font-semibold">
                GSO-PMS
              </span>

            </div>


            {/* PROPERTY NOTICE */}

            <div className="border-t border-black pt-2 text-center text-[9px] font-bold">

              GOVERNMENT PROPERTY - DO NOT REMOVE

            </div>

          </div>

        </div>

      )}


      {/* QR REPRINT HISTORY */}

      <div className="space-y-3 rounded-lg border p-4 print:hidden">

        <div>

          <h2 className="font-semibold">
            QR Issuance History
          </h2>

          <p className="text-xs text-muted-foreground">
            Latest 20 issuance records.
          </p>

        </div>

        {rows.length === 0 ? (

          <p className="py-5 text-center text-sm text-muted-foreground">
            No recorded QR issuances.
          </p>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[600px] text-sm">

              <thead>

                <tr className="border-b text-left">

                  <th className="p-2">Copy No.</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Reason</th>
                  <th className="p-2">Issued By</th>
                  <th className="p-2">Date and Time</th>

                </tr>

              </thead>

              <tbody>

                {rows.slice(0, 20).map(row => (

                  <tr
                    key={row.copy_no}
                    className="border-b align-top"
                  >

                    <td className="p-2">
                      #{row.copy_no}
                    </td>

                    <td className="p-2 font-medium">

                      {row.copy_no === 1
                        ? "Original"
                        : "Replacement"}

                    </td>

                    <td className="max-w-xs whitespace-pre-wrap break-words p-2">

                      {row.reason ??
                        "First recorded issuance"}

                    </td>

                    <td className="p-2">

                      {row.issued_by_name}

                      <p className="text-xs capitalize text-muted-foreground">

                        {row.issued_by_role}

                      </p>

                    </td>

                    <td className="whitespace-nowrap p-2">

                      {new Date(row.issued_at)
                        .toLocaleString("en-PH", {
                          timeZone: "Asia/Manila"
                        })}

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>

  );

}
