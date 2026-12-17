/* Invoice OCR in the browser: Tesseract.js (text) + pdf.js (PDF → image), both loaded from a CDN on demand.
 * Nothing is uploaded: the file is read and recognised inside the browser.
 */
window.TC = window.TC || {};

TC.ocr = (function () {
  const TESSERACT_SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  const PDFJS_SRC = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
  const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
  const LOW_CONFIDENCE = 75;

  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) {
      loaded[src] = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = () => reject(new Error('Could not load the OCR library. Check your internet connection, or use the sample invoice.'));
        document.head.appendChild(s);
      });
    }
    return loaded[src];
  }

  /** Render page 1 of a PDF file to a canvas. */
  async function pdfToCanvas(file) {
    await loadScript(PDFJS_SRC);
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas;
  }

  /** Run OCR on an image source (File, Blob, canvas or URL). onProgress(0..1, label). */
  async function recognize(source, onProgress) {
    await loadScript(TESSERACT_SRC);
    const worker = await window.Tesseract.createWorker('eng', 1, {
      logger: (m) => {
        if (!onProgress) return;
        if (m.status === 'recognizing text') onProgress(0.3 + m.progress * 0.7, 'Reading text…');
        else onProgress(Math.min(0.3, (m.progress || 0) * 0.3), 'Loading OCR engine…');
      },
    });
    try {
      const { data } = await worker.recognize(source);
      return data;
    } finally {
      worker.terminate();
    }
  }

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const DATE_RE = /(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})|(\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4})/i;
  const AMOUNT_RE = /(?:RM\s*)?(\d{1,3}(?:[,\s]\d{3})*(?:\.\d{2})|\d+\.\d{2})/gi;

  function toISO(s) {
    if (!s) return null;
    const named = s.match(/(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})/i);
    if (named) {
      const m = MONTHS[named[2].toLowerCase()];
      return m ? TC.util.parseDMY(`${named[1]}/${m}/${named[3]}`) : null;
    }
    return TC.util.parseDMY(s);
  }
  function amountsIn(text) {
    const out = [];
    let m;
    AMOUNT_RE.lastIndex = 0;
    while ((m = AMOUNT_RE.exec(text))) out.push(Number(m[1].replace(/[,\s]/g, '')));
    return out.filter((n) => !isNaN(n));
  }
  const norm = (s) => String(s).toLowerCase().replace(/\(demo\)|sdn\.?\s*bhd\.?|enterprise|trading/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  /**
   * Pull invoice fields out of Tesseract output.
   * knownSuppliers: [{id, name}] to match the supplier line against.
   * Returns { supplier, number, issueDate, dueDate, total } each as { value, conf }.
   */
  function extract(data, knownSuppliers) {
    const lines = (data.lines || []).map((l) => ({ text: (l.text || '').trim(), conf: Math.round(l.confidence || 0) })).filter((l) => l.text);
    const fullText = lines.map((l) => l.text).join('\n');
    const field = (value, conf) => ({ value: value == null ? '' : value, conf: value == null || value === '' ? 0 : conf });

    // Supplier: a known platform supplier named on the invoice, else the first line with letters (letterhead).
    let supplier = field(null, 0);
    for (const s of knownSuppliers) {
      const key = norm(s.name);
      const hit = lines.find((l) => norm(l.text).includes(key));
      if (hit) { supplier = field(s.name, hit.conf); break; }
    }
    if (!supplier.value) {
      const head = lines.find((l) => /[a-z]{3,}/i.test(l.text) && !/invoice|tax|bill/i.test(l.text));
      if (head) supplier = field(head.text.replace(/\(demo\)/i, '').trim(), Math.min(head.conf, 60));
    }

    // Invoice number
    let number = field(null, 0);
    for (const l of lines) {
      const m = l.text.match(/(?:invoice|inv)\s*(?:no\.?|number|#)?\s*[:#.]?\s*([A-Z0-9][A-Z0-9\-\/]{2,})/i);
      if (m && /\d/.test(m[1]) && !DATE_RE.test(m[1])) { number = field(m[1].toUpperCase(), l.conf); break; }
    }

    // Dates: label "due" → due date; "date" → invoice date; else first/last date found.
    let issueDate = field(null, 0), dueDate = field(null, 0);
    const dated = [];
    for (const l of lines) {
      const m = l.text.match(DATE_RE);
      if (!m) continue;
      const iso = toISO(m[0]);
      if (!iso) continue;
      dated.push({ iso, conf: l.conf });
      if (/due|payable by|pay by/i.test(l.text) && !dueDate.value) dueDate = field(iso, l.conf);
      else if (/date/i.test(l.text) && !issueDate.value) issueDate = field(iso, l.conf);
    }
    if (!issueDate.value && dated.length) issueDate = field(dated[0].iso, Math.min(dated[0].conf, 70));
    if (!dueDate.value) {
      const terms = fullText.match(/(?:terms?|net)\s*[:\-]?\s*(\d{1,3})\s*days/i);
      if (terms && issueDate.value) dueDate = field(TC.util.addDays(issueDate.value, Number(terms[1])), 65);
      else if (dated.length > 1) dueDate = field(dated[dated.length - 1].iso, Math.min(dated[dated.length - 1].conf, 65));
    }

    // Total: the last "total / amount due / jumlah" line with an amount, else the biggest amount.
    let total = field(null, 0);
    const totalLines = lines.filter((l) => /grand\s*total|total|amount\s*due|jumlah|balance\s*due/i.test(l.text) && !/sub\s*-?total/i.test(l.text));
    for (let k = totalLines.length - 1; k >= 0; k--) {
      const amts = amountsIn(totalLines[k].text);
      if (amts.length) { total = field(Math.max(...amts), totalLines[k].conf); break; }
    }
    if (!total.value) {
      const all = amountsIn(fullText);
      if (all.length) total = field(Math.max(...all), 55);
    }

    return { supplier, number, issueDate, dueDate, total, rawText: fullText };
  }

  /** Draw a fictional sample invoice from Telur Ladang Eggs (demo) onto a canvas. */
  function sampleInvoiceCanvas(invoiceNo, issueISO, dueISO) {
    const u = TC.util;
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 1300;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#0F172A';
    const text = (t, x, y, size = 26, weight = '400', align = 'left', color = '#0F172A') => {
      g.font = `${weight} ${size}px Arial, Helvetica, sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(t, x, y);
    };
    text('Telur Ladang Eggs (demo)', 70, 110, 44, '700');
    text('Lot 12, Jalan Ladang, 42700 Banting, Selangor', 70, 155, 24, '400', 'left', '#334155');
    text('SSM: 201801012345   Tel: 03-0000 0000', 70, 190, 24, '400', 'left', '#334155');
    text('INVOICE', 930, 110, 48, '700', 'right', '#1D4ED8');
    g.fillStyle = '#E2E8F0'; g.fillRect(70, 230, 860, 3);
    text('Bill to:', 70, 290, 26, '700');
    text("Sarah's Bakehouse (demo)", 70, 328, 26);
    text('Shah Alam, Selangor', 70, 364, 26);
    text(`Invoice No: ${invoiceNo}`, 560, 290, 28);
    text(`Invoice Date: ${u.fmtDate(issueISO)}`, 560, 330, 28);
    text(`Due Date: ${u.fmtDate(dueISO)}`, 560, 370, 28);
    g.fillStyle = '#F1F5F9'; g.fillRect(70, 440, 860, 56);
    text('Description', 90, 477, 26, '700'); text('Qty', 545, 477, 26, '700', 'right'); text('Unit (RM)', 700, 477, 26, '700', 'right'); text('Amount (RM)', 910, 477, 26, '700', 'right');
    const rows = [['Grade A eggs (30 eggs per tray)', '30', '52.00', '1,560.00'], ['Liquid whole egg 1kg', '20', '39.50', '790.00']];
    rows.forEach((r, k) => {
      const y = 550 + k * 60;
      text(r[0], 90, y, 26); text(r[1], 545, y, 26, '400', 'right'); text(r[2], 700, y, 26, '400', 'right'); text(r[3], 910, y, 26, '400', 'right');
    });
    g.fillStyle = '#E2E8F0'; g.fillRect(500, 680, 430, 3);
    text('Subtotal', 560, 730, 28); text('2,350.00', 910, 730, 28, '400', 'right');
    text('TOTAL: RM 2,350.00', 910, 800, 34, '700', 'right');
    text('Terms: 30 days. Please pay by FPX or bank transfer.', 70, 920, 24, '400', 'left', '#334155');
    text('Fictional invoice for the TimeCredit prototype.', 70, 1220, 22, '400', 'left', '#94A3B8');
    return c;
  }

  return { LOW_CONFIDENCE, loadScript, pdfToCanvas, recognize, extract, sampleInvoiceCanvas };
})();
