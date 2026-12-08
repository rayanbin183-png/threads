const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 48;
const COLORS = {
  burgundy: '0.424 0.082 0.118',
  ink: '0.102 0.137 0.141',
  muted: '0.38 0.40 0.40',
  line: '0.88 0.85 0.82',
  cream: '0.99 0.97 0.94',
  pale: '0.96 0.92 0.87',
  white: '1 1 1',
};

function clean(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdf(value) {
  return clean(value).replace(/[\\()]/g, '\\$&');
}

function text(commands, value, x, top, size = 10, color = COLORS.ink, bold = false, align = 'left') {
  const safe = escapePdf(value);
  const estimatedWidth = safe.length * size * (bold ? 0.55 : 0.51);
  const left = align === 'right' ? x - estimatedWidth : align === 'center' ? x - estimatedWidth / 2 : x;
  commands.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg 1 0 0 1 ${left.toFixed(2)} ${(PAGE_HEIGHT - top).toFixed(2)} Tm (${safe}) Tj ET`);
}

function rect(commands, x, top, width, height, fill, stroke = '', lineWidth = 1) {
  const y = PAGE_HEIGHT - top - height;
  if (fill) commands.push(`${fill} rg ${x} ${y} ${width} ${height} re f`);
  if (stroke) commands.push(`${stroke} RG ${lineWidth} w ${x} ${y} ${width} ${height} re S`);
}

function line(commands, x1, top1, x2, top2, color = COLORS.line, width = 0.7) {
  commands.push(`${color} RG ${width} w ${x1} ${(PAGE_HEIGHT - top1).toFixed(2)} m ${x2} ${(PAGE_HEIGHT - top2).toFixed(2)} l S`);
}

function wrap(value, maxLength) {
  const words = clean(value).split(' ').filter(Boolean);
  if (!words.length) return [''];
  const result = [];
  let current = '';
  for (const word of words) {
    if (word.length > maxLength) {
      if (current) result.push(current);
      current = '';
      for (let index = 0; index < word.length; index += maxLength) result.push(word.slice(index, index + maxLength));
      continue;
    }
    if (current && `${current} ${word}`.length > maxLength) {
      result.push(current);
      current = word;
    } else current = current ? `${current} ${word}` : word;
  }
  if (current) result.push(current);
  return result;
}

function money(value) {
  return `INR ${Number(value || 0).toFixed(2)}`;
}

function paymentMethod(order) {
  if (order.paymentMethod === 'razorpay') return 'Razorpay';
  if (order.paymentMethod === 'wallet') return 'THREADS wallet';
  return 'Cash on Delivery';
}

function paymentStatus(order) {
  return clean(order.paymentStatus || 'not required').replaceAll('_', ' ');
}

function drawPageHeader(commands, order, continued = false) {
  rect(commands, 0, 0, PAGE_WIDTH, continued ? 82 : 124, COLORS.burgundy);
  text(commands, 'THREADS', MARGIN, 48, 22, COLORS.white, true);
  text(commands, 'EVERYDAY ESSENTIALS', MARGIN + 1, 68, 8, '0.98 0.86 0.78', true);
  text(commands, continued ? 'INVOICE - CONTINUED' : 'INVOICE', PAGE_WIDTH - MARGIN, 49, continued ? 16 : 23, COLORS.white, true, 'right');
  text(commands, `ORDER ${order.orderNumber}`, PAGE_WIDTH - MARGIN, 72, 9, '0.98 0.86 0.78', false, 'right');
}

function drawTableHeader(commands, top) {
  rect(commands, MARGIN, top, PAGE_WIDTH - MARGIN * 2, 28, COLORS.pale);
  text(commands, 'PRODUCT', MARGIN + 10, top + 18, 8, COLORS.burgundy, true);
  text(commands, 'SIZE', 333, top + 18, 8, COLORS.burgundy, true);
  text(commands, 'QTY', 380, top + 18, 8, COLORS.burgundy, true, 'center');
  text(commands, 'UNIT PRICE', 476, top + 18, 8, COLORS.burgundy, true, 'right');
  text(commands, 'AMOUNT', PAGE_WIDTH - MARGIN - 10, top + 18, 8, COLORS.burgundy, true, 'right');
}

function newContinuationPage(order) {
  const commands = [];
  drawPageHeader(commands, order, true);
  text(commands, 'ORDER ITEMS', MARGIN, 112, 9, COLORS.burgundy, true);
  drawTableHeader(commands, 126);
  return { commands, y: 154 };
}

function createInvoicePages(order) {
  const pages = [];
  const first = [];
  drawPageHeader(first, order);
  text(first, 'INVOICE DETAILS', MARGIN, 154, 9, COLORS.burgundy, true);
  text(first, 'INVOICE NUMBER', MARGIN, 177, 7, COLORS.muted, true);
  text(first, order.orderNumber, MARGIN, 193, 10, COLORS.ink, true);
  text(first, 'ORDER DATE', 250, 177, 7, COLORS.muted, true);
  text(first, new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), 250, 193, 10, COLORS.ink, true);
  text(first, 'ORDER STATUS', 430, 177, 7, COLORS.muted, true);
  text(first, clean(order.status || 'processing').replaceAll('_', ' ').toUpperCase(), 430, 193, 9, COLORS.ink, true);

  rect(first, MARGIN, 211, 242, 92, COLORS.cream, COLORS.line);
  rect(first, 305, 211, 242, 92, COLORS.cream, COLORS.line);
  text(first, 'BILL TO', MARGIN + 12, 231, 8, COLORS.burgundy, true);
  text(first, 'SHIP TO', 317, 231, 8, COLORS.burgundy, true);
  const customer = order.customer || {};
  const billing = [customer.name, customer.email, customer.phone]
    .filter(Boolean).flatMap((value) => wrap(value, 40)).slice(0, 4);
  const address = order.shippingAddress || {};
  const shipping = [address.recipient, address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country]
    .filter(Boolean).flatMap((value) => wrap(value, 40)).slice(0, 4);
  billing.slice(0, 4).forEach((value, index) => text(first, value, MARGIN + 12, 250 + index * 13, 8, index === 0 ? COLORS.ink : COLORS.muted, index === 0));
  shipping.slice(0, 4).forEach((value, index) => text(first, value, 317, 250 + index * 13, 8, index === 0 ? COLORS.ink : COLORS.muted, index === 0));

  text(first, 'ORDER ITEMS', MARGIN, 329, 9, COLORS.burgundy, true);
  drawTableHeader(first, 340);
  pages.push(first);
  let current = { commands: first, y: 368 };

  const items = order.items || [];
  for (const [index, item] of items.entries()) {
    const nameLines = wrap(item.name, 38);
    const rowHeight = Math.max(38, nameLines.length * 12 + 18);
    const bodyLimit = pages.length === 1 ? 560 : 570;
    if (current.y + rowHeight > bodyLimit) {
      current = newContinuationPage(order);
      pages.push(current.commands);
    }
    const top = current.y;
    nameLines.forEach((value, lineIndex) => text(current.commands, value, MARGIN + 10, top + 15 + lineIndex * 12, 9, COLORS.ink, lineIndex === 0));
    text(current.commands, item.size || '-', 333, top + 17, 9, COLORS.muted);
    text(current.commands, item.quantity, 380, top + 17, 9, COLORS.ink, false, 'center');
    text(current.commands, money(item.unitPrice), 476, top + 17, 9, COLORS.ink, false, 'right');
    text(current.commands, money(item.total), PAGE_WIDTH - MARGIN - 10, top + 17, 9, COLORS.ink, true, 'right');
    line(current.commands, MARGIN, top + rowHeight, PAGE_WIDTH - MARGIN, top + rowHeight);
    current.y += rowHeight;
  }

  const summaryRows = [
    ['Subtotal', money(order.subtotal)],
    ...(Number(order.discount || 0) > 0 ? [[`Discount${order.couponCode ? ` (${order.couponCode})` : ''}`, `-${money(order.discount)}`]] : []),
    ['Shipping', Number(order.delivery || 0) ? money(order.delivery) : 'Free'],
    ['Tax', Number(order.tax || 0) ? money(order.tax) : 'None'],
  ];
  if (current.y + 190 > 760) {
    current = newContinuationPage(order);
    pages.push(current.commands);
  }
  const summaryTop = current.y + 18;
  text(current.commands, 'PAYMENT SUMMARY', PAGE_WIDTH - MARGIN, summaryTop, 9, COLORS.burgundy, true, 'right');
  let rowTop = summaryTop + 22;
  for (const [label, amount] of summaryRows) {
    text(current.commands, label, 355, rowTop, 9, COLORS.muted);
    text(current.commands, amount, PAGE_WIDTH - MARGIN, rowTop, 9, COLORS.ink, true, 'right');
    rowTop += 19;
  }
  line(current.commands, 350, rowTop - 8, PAGE_WIDTH - MARGIN, rowTop - 8, COLORS.line, 1);
  rect(current.commands, 350, rowTop, PAGE_WIDTH - MARGIN - 350, 34, COLORS.burgundy);
  text(current.commands, 'TOTAL AMOUNT', 362, rowTop + 22, 9, COLORS.white, true);
  text(current.commands, money(order.total), PAGE_WIDTH - MARGIN - 11, rowTop + 22, 11, COLORS.white, true, 'right');
  text(current.commands, `Payment: ${paymentMethod(order)} - ${paymentStatus(order)}`, 350, rowTop + 51, 8, COLORS.muted);
  text(current.commands, 'Thank you for shopping with THREADS.', MARGIN, 790, 9, COLORS.burgundy, true);
  pages.forEach((commands, index) => {
    line(commands, MARGIN, 808, PAGE_WIDTH - MARGIN, 808, COLORS.line, 0.6);
    text(commands, 'THREADS | Everyday essentials', MARGIN, 824, 7, COLORS.muted);
    text(commands, `Page ${index + 1} of ${pages.length}`, PAGE_WIDTH - MARGIN, 824, 7, COLORS.muted, false, 'right');
  });
  return pages;
}

function invoicePdf(order) {
  const pages = createInvoicePages(order);
  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  const pageIds = pages.map((_, index) => 5 + index * 2);
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  pages.forEach((commands, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const stream = commands.join('\n');
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}\nendstream`;
  });
  const parts = [Buffer.from('%PDF-1.4\n', 'ascii')];
  const offsets = [0];
  let position = parts[0].length;
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = position;
    const part = Buffer.from(`${id} 0 obj\n${objects[id]}\nendobj\n`, 'ascii');
    parts.push(part);
    position += part.length;
  }
  const xrefOffset = position;
  const xref = [`xref\n0 ${objects.length}\n`, '0000000000 65535 f \n', ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)].join('');
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`, 'ascii'));
  return Buffer.concat(parts);
}

module.exports = invoicePdf;
