export interface DocxInvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}
export interface DocxInvoiceInput {
  invoiceNumber: string; issueDate: string; dueDate?: string; seller: string; customer: string;
  description?: string; quantity?: number; unitPrice?: number; lineItems?: DocxInvoiceLineItem[];
  taxRatePercent?: number; paymentDetails?: string; currency?: string; notes?: string;
}
const enc = new TextEncoder();
const XML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const esc = (v: unknown) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"']/g, character => XML_ENTITIES[character]);
function crc32(a: Uint8Array): number { let c=0xffffffff; for(const b of a){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);} return (c^0xffffffff)>>>0; }
function zip(files: Array<[string,string]>): Uint8Array {
 const locals:Uint8Array[]=[]; const centrals:Uint8Array[]=[]; let offset=0;
 for(const [filename,text] of files){const n=enc.encode(filename),d=enc.encode(text),crc=crc32(d);
  const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);h.set(n,30);locals.push(h,d);
  const z=new Uint8Array(46+n.length),q=new DataView(z.buffer);q.setUint32(0,0x02014b50,true);q.setUint16(4,20,true);q.setUint16(6,20,true);q.setUint16(8,0x800,true);q.setUint32(16,crc,true);q.setUint32(20,d.length,true);q.setUint32(24,d.length,true);q.setUint16(28,n.length,true);q.setUint32(42,offset,true);z.set(n,46);centrals.push(z);offset+=h.length+d.length;
 }
 const size=centrals.reduce((s,a)=>s+a.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
 const parts=[...locals,...centrals,end],out=new Uint8Array(parts.reduce((s,a)=>s+a.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;
}
const p=(text:string,style?:string)=>'<w:p>'+(style?'<w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>':'')+'<w:r><w:t xml:space="preserve">'+esc(text)+'</w:t></w:r></w:p>';
function makeDocx(body:string):Uint8Array {
 const doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>';
 return zip([
 ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
 ['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
 ['word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
 ['word/styles.xml','<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="1F2937"/></w:rPr><w:pPr><w:spacing w:after="240"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style></w:styles>'],
 ['word/document.xml',doc]
 ]);
}
export function createEditableDocx(title:string,body:string):Uint8Array {
 if(!title.trim()||title.length>180)throw new Error('Document title must be between 1 and 180 characters.');
 if(!body.trim()||body.length>100000)throw new Error('Document body must be between 1 and 100,000 characters.');
 return makeDocx(p(title,'Title')+body.split(/\r?\n/).map(line=>p(line)).join(''));
}
function isValidIsoDate(value:string):boolean {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const [year,month,day]=value.split('-').map(Number);
 const date=new Date(Date.UTC(year,month-1,day));
 return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;
}
export function createInvoiceDocx(input:DocxInvoiceInput):Uint8Array {
 if(!input.invoiceNumber.trim()||!input.issueDate.trim()||!input.seller.trim()||!input.customer.trim())throw new Error('Invoice number, date, seller and customer are required.');
 if(input.invoiceNumber.length>80||input.seller.length>180||input.customer.length>180)throw new Error('Invoice number must be at most 80 characters and seller/customer names at most 180 characters.');
 if(!isValidIsoDate(input.issueDate))throw new Error('Invoice issue date must be a real date in YYYY-MM-DD format.');
 if(input.dueDate!==undefined&&input.dueDate!==''&&(!isValidIsoDate(input.dueDate)||input.dueDate<input.issueDate))throw new Error('Invoice due date must be a real date on or after the issue date.');
 if((input.paymentDetails?.length??0)>1000||(input.notes?.length??0)>2000)throw new Error('Payment details are limited to 1,000 characters and notes to 2,000 characters.');
 const items=input.lineItems ?? (input.description?.trim() ? [{description:input.description,quantity:input.quantity ?? 1,unitPrice:input.unitPrice ?? 0}] : []);
 if(!items.length||items.length>40)throw new Error('Add between 1 and 40 invoice line items.');
 for(const item of items){if(!item.description.trim()||item.description.length>300)throw new Error('Each line item needs a description of at most 300 characters.');if(!Number.isFinite(item.quantity)||item.quantity<=0||!Number.isFinite(item.unitPrice)||item.unitPrice<0)throw new Error('Invoice quantities must be positive and unit prices cannot be negative.');}
 const taxRate=input.taxRatePercent ?? 0;
 if(!Number.isFinite(taxRate)||taxRate<0||taxRate>100)throw new Error('Tax rate must be between 0 and 100 percent.');
 const currency=input.currency||'GBP';
 if(!['GBP','USD','EUR','AUD','CAD'].includes(currency))throw new Error('Currency must be one of GBP, USD, EUR, AUD or CAD.');
 const money=(n:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency}).format(n);
 const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
 const amounts=items.map(item=>round(item.quantity*item.unitPrice)),subtotal=round(amounts.reduce((sum,n)=>sum+n,0)),tax=round(subtotal*taxRate/100),total=round(subtotal+tax);
 if(![...amounts,subtotal,tax,total].every(Number.isFinite))throw new Error('Invoice total is outside the supported numeric range.');
 const cell=(s:string,w:number)=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/></w:tcPr>'+p(s)+'</w:tc>';
 const tr=(cells:string[])=>'<w:tr>'+cells.map((s,i)=>cell(s,[4400,1100,1700,1826][i])).join('')+'</w:tr>';
 const table='<w:tbl><w:tblPr><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(e=>'<w:'+e+' w:val="single" w:sz="4" w:color="B8C2CC"/>').join('')+'</w:tblBorders></w:tblPr>'+tr(['Description','Qty','Unit price','Amount'])+items.map((item,i)=>tr([item.description,String(item.quantity),money(item.unitPrice),money(amounts[i])])).join('')+'</w:tbl>';
 const body=[p('INVOICE','Title'),p('Invoice number: '+input.invoiceNumber),p('Issue date: '+input.issueDate),...(input.dueDate?[p('Due date: '+input.dueDate)]:[]),p('From: '+input.seller),p('Bill to: '+input.customer),p(''),table,p('Subtotal: '+money(subtotal)),...(taxRate>0?[p('Tax ('+taxRate+'%): '+money(tax) )]:[]),p('Total due: '+money(total),'Subtitle'),...(input.paymentDetails?.trim()?[p('Payment details: '+input.paymentDetails.trim())]:[]),...(input.notes?.trim()?[p('Notes: '+input.notes.trim())]:[])].join('');
 return makeDocx(body);
}
