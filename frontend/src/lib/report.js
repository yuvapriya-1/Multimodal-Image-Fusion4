import { api } from "./api";
import { formatDate, formatDuration, num, shortId } from "./format";

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function resolveImageDataUrl(src, recordId, name) {
  if (typeof src === "string" && src.startsWith("data:image/")) return src;
  if (typeof src === "string" && src) {
    try {
      const res = await fetch(src);
      if (res.ok) return await blobToDataUrl(await res.blob());
    } catch {
      /* fallback to authenticated API fetch */
    }
  }
  try {
    const blob = await api.imageBlob(recordId, name);
    return await blobToDataUrl(blob);
  } catch {
    return null;
  }
}

export async function downloadDetailedReport(record, { images = {}, locale = "en-IN" } = {}) {
  const [{ jsPDF }, ctData, mriData, fusedData] = await Promise.all([
    import("jspdf"),
    resolveImageDataUrl(images.ct, record.id, "ct"),
    resolveImageDataUrl(images.mri, record.id, "mri"),
    resolveImageDataUrl(images.fused || record.thumbnail, record.id, "fused"),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const m = 14;
  const cw = pageW - m * 2; // 182mm

  // ---------- 1. Header Banner ----------
  doc.setFillColor(28, 31, 62); // #1c1f3e
  doc.roundedRect(m, 12, cw, 28, 4, 4, "F");
  // Accent stripe
  doc.setFillColor(79, 70, 229); // #4f46e5
  doc.roundedRect(m, 12, 4, 28, 2, 2, "F");

  // Brand mark
  doc.setFillColor(124, 58, 237); // #7c3aed
  doc.roundedRect(m + 9, 18, 12, 12, 3, 3, "F");
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.7);
  doc.lines([[2, 0], [1.2, -3.2], [1.6, 6.4], [1.4, -3.2], [2, 0]], m + 10.9, 24);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("FusionScan", m + 25, 23.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(200, 205, 247);
  doc.text("CT-MRI Multimodal Image Fusion Report", m + 25, 29.5);

  // Right header metadata
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(126, 231, 247);
  doc.text(`Session #${shortId(record.id)}`, pageW - m - 6, 22, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(200, 205, 247);
  doc.text(formatDate(record.created_at, locale), pageW - m - 6, 28, { align: "right" });
  doc.text("Status: Completed", pageW - m - 6, 33, { align: "right" });

  let y = 47;

  // ---------- 2. Imaging Results ----------
  doc.setTextColor(28, 31, 62);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Imaging Results", m, y);
  y += 4;

  const sizeStr = record.params?.image_size?.join(" x ") || "—";
  const imgItems = [
    { label: "CT Input", sub: sizeStr, data: ctData, accent: [79, 70, 229] },
    { label: "MRI Input", sub: sizeStr, data: mriData, accent: [192, 38, 211] },
    { label: "Fused Output", sub: "Wavelet + ResNet-18", data: fusedData, accent: [6, 182, 212] },
  ];
  const cardW = (cw - 8) / 3; // 58mm
  const cardH = 60;

  imgItems.forEach((item, idx) => {
    const x = m + idx * (cardW + 4);
    doc.setFillColor(249, 250, 255);
    doc.setDrawColor(224, 228, 244);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, cardW, cardH, 3, 3, "FD");

    // Stage box
    doc.setFillColor(15, 18, 41);
    doc.roundedRect(x + 3, y + 3, cardW - 6, 44, 2, 2, "F");
    if (item.data) {
      try {
        doc.addImage(item.data, "PNG", x + 5, y + 4.5, cardW - 10, 41, undefined, "FAST");
      } catch {
        doc.setTextColor(180, 186, 215);
        doc.setFontSize(8);
        doc.text("Image unavailable", x + cardW / 2, y + 25, { align: "center" });
      }
    } else {
      doc.setTextColor(180, 186, 215);
      doc.setFontSize(8);
      doc.text("Image unavailable", x + cardW / 2, y + 25, { align: "center" });
    }

    // Accent dot + caption
    doc.setFillColor(...item.accent);
    doc.circle(x + 5.5, y + 51.5, 1.3, "F");
    doc.setTextColor(28, 31, 62);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(item.label, x + 8.5, y + 52.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 106, 148);
    doc.text(item.sub, x + 8.5, y + 56.8);
  });

  y += cardH + 8;

  // ---------- 3. KPI Summary Strip ----------
  const metrics = record.metrics ?? {};
  const kpis = [
    { label: "SSIM (Avg)", val: num(metrics.ssim_avg, 3), color: [79, 70, 229] },
    { label: "PSNR (Avg)", val: `${num(metrics.psnr_avg, 1)} dB`, color: [6, 182, 212] },
    { label: "Entropy", val: num(metrics.entropy, 2), color: [245, 158, 11] },
    { label: "Mutual Info", val: num(metrics.mutual_information, 2), color: [16, 185, 129] },
  ];
  const kpiW = (cw - 9) / 4;
  kpis.forEach((k, idx) => {
    const x = m + idx * (kpiW + 3);
    doc.setFillColor(244, 246, 252);
    doc.setDrawColor(224, 228, 244);
    doc.roundedRect(x, y, kpiW, 18, 2.5, 2.5, "FD");
    doc.setFillColor(...k.color);
    doc.roundedRect(x, y, kpiW, 1.6, 1, 1, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(85, 91, 132);
    doc.text(k.label, x + 4, y + 7);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(28, 31, 62);
    doc.text(String(k.val), x + 4, y + 14);
  });

  y += 25;

  // ---------- 4. Image Quality Metrics Table ----------
  doc.setTextColor(28, 31, 62);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Image Quality Metrics", m, y);
  y += 4;

  // Table header
  doc.setFillColor(238, 241, 250);
  doc.rect(m, y, cw, 8, "F");
  doc.setFontSize(8);
  doc.setTextColor(85, 91, 132);
  doc.text("METRIC", m + 3, y + 5.4);
  doc.text("VALUE", m + 56, y + 5.4);
  doc.text("BREAKDOWN", m + 82, y + 5.4);
  doc.text("INTERPRETATION", m + 118, y + 5.4);
  y += 8;

  const rows = [
    [
      "SSIM (Structural Similarity)",
      num(metrics.ssim_avg, 3),
      `CT ${num(metrics.ssim_ct, 3)} | MRI ${num(metrics.ssim_mri, 3)}`,
      "Closer to 1.0 indicates stronger structural preservation.",
    ],
    [
      "PSNR (Peak SNR)",
      `${num(metrics.psnr_avg, 1)} dB`,
      `CT ${num(metrics.psnr_ct, 1)} | MRI ${num(metrics.psnr_mri, 1)}`,
      "Higher dB reflects lower reconstruction noise & distortion.",
    ],
    [
      "Entropy (Detail Content)",
      num(metrics.entropy, 2),
      "—",
      "Measures richness of intensity detail in the fused slice.",
    ],
    [
      "Mutual Information (MI)",
      num(metrics.mutual_information, 2),
      "—",
      "Quantifies anatomical info transferred from CT & MRI.",
    ],
  ];

  rows.forEach((row, idx) => {
    const rowH = 11.5;
    if (idx % 2 === 1) {
      doc.setFillColor(250, 251, 255);
      doc.rect(m, y, cw, rowH, "F");
    }
    doc.setDrawColor(234, 237, 247);
    doc.line(m, y + rowH, m + cw, y + rowH);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(28, 31, 62);
    doc.text(row[0], m + 3, y + 6.8);

    doc.text(String(row[1]), m + 56, y + 6.8);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(68, 74, 120);
    doc.text(row[2], m + 82, y + 6.8);

    const wrapped = doc.splitTextToSize(row[3], 61);
    doc.text(wrapped, m + 118, y + 5.2);
    y += rowH;
  });

  y += 8;

  // ---------- 5. Processing & Registration Details ----------
  doc.setTextColor(28, 31, 62);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Processing & Registration Details", m, y);
  y += 4;

  const reg = record.registration ?? {};
  const regText = reg.applied
    ? `Applied (${reg.rotation_deg ?? 0} deg, ${reg.scale ?? 1}x)`
    : reg.note || "Not needed (aligned)";
  const model = record.model?.backbone || record.model?.name || "ResNet-18 + Wavelet";
  const temp = record.params?.softmax_temperature ?? "—";

  const leftBox = [
    ["Registration", regText],
    ["Output Dimensions", sizeStr],
    ["Mean CT Weight", num(record.ct_weight_mean, 3)],
  ];
  const rightBox = [
    ["Total Processing Time", formatDuration(record.timings_ms?.total_ms)],
    ["Fusion Model", model],
    ["Softmax Temperature", String(temp)],
  ];

  const boxW = (cw - 6) / 2;
  const boxH = 31;
  [leftBox, rightBox].forEach((entries, idx) => {
    const x = m + idx * (boxW + 6);
    doc.setFillColor(249, 250, 255);
    doc.setDrawColor(224, 228, 244);
    doc.roundedRect(x, y, boxW, boxH, 3, 3, "FD");
    entries.forEach(([k, v], rIdx) => {
      const ry = y + 8 + rIdx * 9;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 106, 148);
      doc.text(k, x + 5, ry);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(28, 31, 62);
      doc.text(String(v), x + boxW - 5, ry, { align: "right" });
      if (rIdx < entries.length - 1) {
        doc.setDrawColor(235, 238, 248);
        doc.line(x + 5, ry + 3, x + boxW - 5, ry + 3);
      }
    });
  });

  y += boxH + 8;

  // ---------- 6. Disclaimer ----------
  const disclaimer = record.disclaimer || "For research and educational use only. Not for clinical diagnosis.";
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(254, 215, 170);
  doc.roundedRect(m, y, cw, 16, 2.5, 2.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(154, 52, 18);
  doc.text("Disclaimer:", m + 4, y + 6.5);
  doc.setFont("helvetica", "normal");
  const discLines = doc.splitTextToSize(disclaimer, cw - 28);
  doc.text(discLines, m + 24, y + 6.5);

  // ---------- Footer ----------
  doc.setFontSize(7.5);
  doc.setTextColor(130, 136, 172);
  doc.text(`Record ID: ${record.id}`, m, pageH - 10);
  doc.text("Generated by FusionScan · Page 1 of 1", pageW - m, pageH - 10, { align: "right" });

  doc.save(`fusionscan_${shortId(record.id)}_report.pdf`);
}
