'use client';

import { FormEvent, useCallback, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

type LineItem = {
  id: string;
  description: string;
  hsn: string;
  quantity: number;
  unit: string;
  rate: number;
  taxRate: number;
};

type Adjustment = {
  label: string;
  amount: number;
  type: 'charge' | 'discount';
};

type FormState = {
  issuerName: string;
  issuerAddress: string;
  issuerGST: string;
  issuerContact: string;
  challanNumber: string;
  challanDate: string;
  dueDate: string;
  reference: string;
  customerName: string;
  customerAddress: string;
  customerGST: string;
  customerContact: string;
  supplyPlace: string;
  transportMode: string;
  vehicleNumber: string;
  eWayBill: string;
  notes: string;
  bankName: string;
  bankAccount: string;
  bankIFSC: string;
  adjustments: Adjustment[];
};

const emptyLineItem = (): LineItem => ({
  id: crypto.randomUUID(),
  description: '',
  hsn: '',
  quantity: 1,
  unit: '',
  rate: 0,
  taxRate: 18
});

const defaultFormState: FormState = {
  issuerName: 'Acme Logistics Pvt Ltd',
  issuerAddress: '123 Industrial Estate, Mumbai, Maharashtra - 400001',
  issuerGST: '27ABCDE1234F1Z5',
  issuerContact: '+91 98765 43210 | accounts@acmelogistics.in',
  challanNumber: 'ACL-2024-001',
  challanDate: new Date().toISOString().slice(0, 10),
  dueDate: '',
  reference: 'PO/REF-7788',
  customerName: 'Bright Retail Stores',
  customerAddress: '45 Market Road, Pune, Maharashtra - 411001',
  customerGST: '27BRGST2234G1XY',
  customerContact: '+91 90123 45678 | billing@brightretail.in',
  supplyPlace: 'Maharashtra',
  transportMode: 'Road',
  vehicleNumber: '',
  eWayBill: '',
  notes: 'Goods once dispatched will not be taken back. Please make payment within 15 days.',
  bankName: 'HDFC Bank',
  bankAccount: '50200011223344',
  bankIFSC: 'HDFC0001234',
  adjustments: [
    { label: 'Packing Charges', amount: 250, type: 'charge' },
    { label: 'Loyalty Discount', amount: 150, type: 'discount' }
  ]
};

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2
});

export default function Home() {
  const [form, setForm] = useState<FormState>(defaultFormState);
  const [lineItems, setLineItems] = useState<LineItem[]>([
    {
      id: crypto.randomUUID(),
      description: 'Premium Packaging Boxes',
      hsn: '4819',
      quantity: 50,
      unit: 'pcs',
      rate: 120,
      taxRate: 18
    },
    {
      id: crypto.randomUUID(),
      description: 'Logistics Consultation & Handling',
      hsn: '9967',
      quantity: 1,
      unit: 'service',
      rate: 3500,
      taxRate: 18
    }
  ]);
  const [showEditor, setShowEditor] = useState(true);
  const previewRef = useRef<HTMLDivElement>(null);

  const totals = useMemo(() => {
    const subtotal = lineItems.reduce((sum, item) => sum + item.quantity * item.rate, 0);
    const taxBreakdown = lineItems.reduce<Record<number, number>>((acc, item) => {
      const base = item.quantity * item.rate;
      const taxAmount = (base * item.taxRate) / 100;
      acc[item.taxRate] = (acc[item.taxRate] ?? 0) + taxAmount;
      return acc;
    }, {});
    const taxTotal = Object.values(taxBreakdown).reduce((sum, amount) => sum + amount, 0);
    const additionalCharges = form.adjustments
      .filter((adj) => adj.type === 'charge')
      .reduce((sum, adj) => sum + adj.amount, 0);
    const discounts = form.adjustments
      .filter((adj) => adj.type === 'discount')
      .reduce((sum, adj) => sum + adj.amount, 0);
    const grandTotal = subtotal + taxTotal + additionalCharges - discounts;

    return {
      subtotal,
      taxBreakdown,
      taxTotal,
      additionalCharges,
      discounts,
      grandTotal
    };
  }, [form.adjustments, lineItems]);

  const updateFormField = useCallback(
    (field: keyof FormState, value: string) => {
      setForm((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const updateAdjustment = useCallback((index: number, partial: Partial<Adjustment>) => {
    setForm((prev) => {
      const adjustments = prev.adjustments.map((adj, idx) => (idx === index ? { ...adj, ...partial } : adj));
      return { ...prev, adjustments };
    });
  }, []);

  const addAdjustment = useCallback(() => {
    setForm((prev) => ({
      ...prev,
      adjustments: [...prev.adjustments, { label: 'New Charge', amount: 0, type: 'charge' }]
    }));
  }, []);

  const removeAdjustment = useCallback((index: number) => {
    setForm((prev) => ({
      ...prev,
      adjustments: prev.adjustments.filter((_, idx) => idx !== index)
    }));
  }, []);

  const handleLineItemChange = useCallback((id: string, partial: Partial<LineItem>) => {
    setLineItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...partial } : item)));
  }, []);

  const addLineItem = useCallback(() => {
    setLineItems((prev) => [...prev, emptyLineItem()]);
  }, []);

  const removeLineItem = useCallback((id: string) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const resetForm = useCallback(() => {
    setForm(defaultFormState);
    setLineItems([emptyLineItem()]);
  }, []);

  const generatePdf = useCallback(async () => {
    if (!previewRef.current) {
      return;
    }

    const canvas = await html2canvas(previewRef.current, {
      scale: 2,
      backgroundColor: '#ffffff'
    });
    const data = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const imgProps = pdf.getImageProperties(data);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    let position = 0;
    let heightLeft = pdfHeight;

    pdf.addImage(data, 'PNG', 0, position, pdfWidth, pdfHeight);
    heightLeft -= pdf.internal.pageSize.getHeight();

    while (heightLeft > 0) {
      position = heightLeft - pdfHeight;
      pdf.addPage();
      pdf.addImage(data, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pdf.internal.pageSize.getHeight();
    }

    pdf.save(`${form.challanNumber || 'challan'}.pdf`);
  }, [form.challanNumber]);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      generatePdf().catch((error) => {
        console.error('Failed to generate PDF', error);
      });
    },
    [generatePdf]
  );

  return (
    <main className="wrapper">
      <header className="top-bar">
        <div>
          <h1>Challan Generator</h1>
          <p>Create GST compliant challans with downloadable PDF in minutes.</p>
        </div>
        <div className="actions">
          <button type="button" onClick={() => setShowEditor((prev) => !prev)}>
            {showEditor ? 'Hide Editor' : 'Show Editor'}
          </button>
          <button type="button" className="secondary" onClick={resetForm}>
            Reset
          </button>
          <button type="button" className="primary" onClick={generatePdf}>
            Download PDF
          </button>
        </div>
      </header>
      <section className="layout">
        {showEditor && (
          <form className="editor" onSubmit={handleSubmit}>
            <section>
              <h2>Issuer Details</h2>
              <div className="grid">
                <label>
                  Business Name
                  <input
                    type="text"
                    value={form.issuerName}
                    onChange={(event) => updateFormField('issuerName', event.target.value)}
                  />
                </label>
                <label>
                  GSTIN
                  <input
                    type="text"
                    value={form.issuerGST}
                    onChange={(event) => updateFormField('issuerGST', event.target.value.toUpperCase())}
                  />
                </label>
                <label>
                  Contact
                  <input
                    type="text"
                    value={form.issuerContact}
                    onChange={(event) => updateFormField('issuerContact', event.target.value)}
                  />
                </label>
                <label className="full">
                  Address
                  <textarea
                    value={form.issuerAddress}
                    onChange={(event) => updateFormField('issuerAddress', event.target.value)}
                    rows={3}
                  />
                </label>
              </div>
            </section>

            <section>
              <h2>Challan Details</h2>
              <div className="grid">
                <label>
                  Challan Number
                  <input
                    type="text"
                    value={form.challanNumber}
                    onChange={(event) => updateFormField('challanNumber', event.target.value)}
                    required
                  />
                </label>
                <label>
                  Challan Date
                  <input
                    type="date"
                    value={form.challanDate}
                    onChange={(event) => updateFormField('challanDate', event.target.value)}
                  />
                </label>
                <label>
                  Due Date
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(event) => updateFormField('dueDate', event.target.value)}
                  />
                </label>
                <label>
                  Reference
                  <input
                    type="text"
                    value={form.reference}
                    onChange={(event) => updateFormField('reference', event.target.value)}
                  />
                </label>
              </div>
            </section>

            <section>
              <h2>Customer Details</h2>
              <div className="grid">
                <label>
                  Customer Name
                  <input
                    type="text"
                    value={form.customerName}
                    onChange={(event) => updateFormField('customerName', event.target.value)}
                  />
                </label>
                <label>
                  GSTIN
                  <input
                    type="text"
                    value={form.customerGST}
                    onChange={(event) => updateFormField('customerGST', event.target.value.toUpperCase())}
                  />
                </label>
                <label>
                  Contact
                  <input
                    type="text"
                    value={form.customerContact}
                    onChange={(event) => updateFormField('customerContact', event.target.value)}
                  />
                </label>
                <label className="full">
                  Address
                  <textarea
                    value={form.customerAddress}
                    onChange={(event) => updateFormField('customerAddress', event.target.value)}
                    rows={3}
                  />
                </label>
              </div>
            </section>

            <section>
              <h2>Logistics</h2>
              <div className="grid">
                <label>
                  Place of Supply
                  <input
                    type="text"
                    value={form.supplyPlace}
                    onChange={(event) => updateFormField('supplyPlace', event.target.value)}
                  />
                </label>
                <label>
                  Mode of Transport
                  <input
                    type="text"
                    value={form.transportMode}
                    onChange={(event) => updateFormField('transportMode', event.target.value)}
                  />
                </label>
                <label>
                  Vehicle Number
                  <input
                    type="text"
                    value={form.vehicleNumber}
                    onChange={(event) => updateFormField('vehicleNumber', event.target.value.toUpperCase())}
                  />
                </label>
                <label>
                  E-Way Bill No.
                  <input
                    type="text"
                    value={form.eWayBill}
                    onChange={(event) => updateFormField('eWayBill', event.target.value.toUpperCase())}
                  />
                </label>
              </div>
            </section>

            <section>
              <h2>Line Items</h2>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>HSN/SAC</th>
                      <th>Qty</th>
                      <th>Unit</th>
                      <th>Rate</th>
                      <th>GST %</th>
                      <th>Amount</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <input
                            type="text"
                            value={item.description}
                            onChange={(event) => handleLineItemChange(item.id, { description: event.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            value={item.hsn}
                            onChange={(event) => handleLineItemChange(item.id, { hsn: event.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={item.quantity}
                            onChange={(event) =>
                              handleLineItemChange(item.id, { quantity: Number(event.target.value) || 0 })
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(event) => handleLineItemChange(item.id, { unit: event.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={item.rate}
                            onChange={(event) =>
                              handleLineItemChange(item.id, { rate: Number(event.target.value) || 0 })
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={item.taxRate}
                            onChange={(event) =>
                              handleLineItemChange(item.id, { taxRate: Number(event.target.value) || 0 })
                            }
                          />
                        </td>
                        <td data-align="right">
                          {currencyFormatter.format(item.quantity * item.rate)}
                        </td>
                        <td>
                          <button type="button" className="icon" onClick={() => removeLineItem(item.id)}>
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="table-actions">
                <button type="button" onClick={addLineItem}>
                  + Add Line Item
                </button>
              </div>
            </section>

            <section>
              <h2>Adjustments</h2>
              <div className="adjustments">
                {form.adjustments.map((adj, index) => (
                  <div className="adjustment" key={`${adj.label}-${index}`}>
                    <input
                      type="text"
                      value={adj.label}
                      onChange={(event) => updateAdjustment(index, { label: event.target.value })}
                    />
                    <input
                      type="number"
                      step={0.01}
                      value={adj.amount}
                      onChange={(event) => updateAdjustment(index, { amount: Number(event.target.value) || 0 })}
                    />
                    <select
                      value={adj.type}
                      onChange={(event) => updateAdjustment(index, { type: event.target.value as Adjustment['type'] })}
                    >
                      <option value="charge">Charge</option>
                      <option value="discount">Discount</option>
                    </select>
                    <button type="button" className="icon" onClick={() => removeAdjustment(index)}>
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <div className="table-actions">
                <button type="button" onClick={addAdjustment}>
                  + Add Adjustment
                </button>
              </div>
            </section>

            <section>
              <h2>Bank Details</h2>
              <div className="grid">
                <label>
                  Bank
                  <input
                    type="text"
                    value={form.bankName}
                    onChange={(event) => updateFormField('bankName', event.target.value)}
                  />
                </label>
                <label>
                  Account No.
                  <input
                    type="text"
                    value={form.bankAccount}
                    onChange={(event) => updateFormField('bankAccount', event.target.value)}
                  />
                </label>
                <label>
                  IFSC
                  <input
                    type="text"
                    value={form.bankIFSC}
                    onChange={(event) => updateFormField('bankIFSC', event.target.value.toUpperCase())}
                  />
                </label>
              </div>
            </section>

            <section>
              <h2>Notes</h2>
              <textarea
                value={form.notes}
                onChange={(event) => updateFormField('notes', event.target.value)}
                rows={4}
              />
            </section>

            <footer className="editor-footer">
              <button type="submit" className="primary">
                Generate PDF
              </button>
            </footer>
          </form>
        )}

        <div className="preview-wrapper">
          <div className="preview" ref={previewRef}>
            <div className="preview-header">
              <div>
                <h2>{form.issuerName}</h2>
                <p>{form.issuerAddress}</p>
                <p>GSTIN: {form.issuerGST}</p>
                <p>{form.issuerContact}</p>
              </div>
              <div className="preview-meta">
                <h3>Delivery Challan</h3>
                <dl>
                  <div>
                    <dt>Challan No.</dt>
                    <dd>{form.challanNumber}</dd>
                  </div>
                  <div>
                    <dt>Challan Date</dt>
                    <dd>{form.challanDate || '—'}</dd>
                  </div>
                  <div>
                    <dt>Due Date</dt>
                    <dd>{form.dueDate || '—'}</dd>
                  </div>
                  <div>
                    <dt>Reference</dt>
                    <dd>{form.reference || '—'}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="preview-grid">
              <div>
                <h4>Bill To</h4>
                <p>{form.customerName}</p>
                <p>{form.customerAddress}</p>
                <p>GSTIN: {form.customerGST || '—'}</p>
                <p>{form.customerContact || '—'}</p>
              </div>
              <div>
                <h4>Shipping Details</h4>
                <p>Place of Supply: {form.supplyPlace || '—'}</p>
                <p>Transport Mode: {form.transportMode || '—'}</p>
                <p>Vehicle No: {form.vehicleNumber || '—'}</p>
                <p>E-Way Bill: {form.eWayBill || '—'}</p>
              </div>
            </div>

            <table className="preview-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Description</th>
                  <th>HSN/SAC</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Rate</th>
                  <th>Amount</th>
                  <th>GST %</th>
                  <th>GST Amt</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.length === 0 && (
                  <tr>
                    <td colSpan={9} data-align="center">
                      No line items added.
                    </td>
                  </tr>
                )}
                {lineItems.map((item, index) => {
                  const baseAmount = item.quantity * item.rate;
                  const taxAmount = (baseAmount * item.taxRate) / 100;
                  return (
                    <tr key={item.id}>
                      <td>{index + 1}</td>
                      <td>{item.description || '—'}</td>
                      <td>{item.hsn || '—'}</td>
                      <td data-align="right">{item.quantity.toFixed(2)}</td>
                      <td>{item.unit || '—'}</td>
                      <td data-align="right">{currencyFormatter.format(item.rate)}</td>
                      <td data-align="right">{currencyFormatter.format(baseAmount)}</td>
                      <td data-align="right">{item.taxRate.toFixed(0)}%</td>
                      <td data-align="right">{currencyFormatter.format(taxAmount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="preview-summary">
              <div>
                <h4>Bank Details</h4>
                <p>{form.bankName || '—'}</p>
                <p>Account No: {form.bankAccount || '—'}</p>
                <p>IFSC: {form.bankIFSC || '—'}</p>
              </div>
              <div>
                <table>
                  <tbody>
                    <tr>
                      <th>Subtotal</th>
                      <td>{currencyFormatter.format(totals.subtotal)}</td>
                    </tr>
                    {Object.entries(totals.taxBreakdown).map(([taxRate, amount]) => (
                      <tr key={taxRate}>
                        <th>GST {taxRate}%</th>
                        <td>{currencyFormatter.format(amount)}</td>
                      </tr>
                    ))}
                    {form.adjustments
                      .filter((adj) => adj.type === 'charge')
                      .map((adj, index) => (
                        <tr key={`charge-${index}`}>
                          <th>{adj.label}</th>
                          <td>{currencyFormatter.format(adj.amount)}</td>
                        </tr>
                      ))}
                    {form.adjustments
                      .filter((adj) => adj.type === 'discount')
                      .map((adj, index) => (
                        <tr key={`discount-${index}`}>
                          <th>{adj.label}</th>
                          <td>-{currencyFormatter.format(adj.amount)}</td>
                        </tr>
                      ))}
                    <tr className="grand-total">
                      <th>Total</th>
                      <td>{currencyFormatter.format(totals.grandTotal)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="preview-notes">
              <h4>Notes</h4>
              <p>{form.notes || '—'}</p>
            </div>

            <div className="preview-footer">
              <div>
                <p>Receiver&apos;s Signature</p>
                <div className="signature" />
              </div>
              <div>
                <p>For {form.issuerName}</p>
                <div className="signature" />
                <p>Authorised Signatory</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <style jsx>{`
        .wrapper {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          padding: 2rem;
          gap: 1.5rem;
        }

        .top-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
          align-items: center;
          justify-content: space-between;
        }

        .top-bar h1 {
          margin: 0;
          font-size: 2rem;
        }

        .top-bar p {
          margin: 0.25rem 0 0;
          color: #4b5563;
        }

        .actions {
          display: flex;
          gap: 0.75rem;
          align-items: center;
        }

        button {
          padding: 0.5rem 1rem;
          border-radius: 0.5rem;
          border: 1px solid #d1d5db;
          background: #fff;
          cursor: pointer;
          font-weight: 600;
          transition: background 0.2s ease, transform 0.2s ease;
        }

        button:hover {
          background: #f3f4f6;
        }

        button.primary {
          background: #2563eb;
          border-color: #2563eb;
          color: #fff;
        }

        button.primary:hover {
          background: #1d4ed8;
        }

        button.secondary {
          background: #f9fafb;
          border-color: #cbd5f5;
        }

        button.icon {
          width: 2rem;
          height: 2rem;
          padding: 0;
          border-radius: 999px;
          display: grid;
          place-items: center;
        }

        .layout {
          flex: 1;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 1.5rem;
        }

        .editor {
          background: #ffffff;
          border-radius: 1rem;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.1);
          padding: 1.5rem;
          overflow: auto;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          max-height: calc(100vh - 6rem);
        }

        .editor section {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .editor h2 {
          margin: 0;
          font-size: 1.125rem;
        }

        .grid {
          display: grid;
          gap: 1rem;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        }

        label {
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
          font-size: 0.875rem;
          color: #4b5563;
        }

        label input,
        label textarea,
        label select,
        .adjustment input,
        .adjustment select,
        .table-wrapper input {
          width: 100%;
          padding: 0.55rem 0.75rem;
          border-radius: 0.6rem;
          border: 1px solid #d1d5db;
          background: #f9fafb;
          font-size: 0.95rem;
          transition: border-color 0.2s ease, background 0.2s ease;
        }

        label textarea {
          resize: vertical;
        }

        label input:focus,
        label textarea:focus,
        .adjustment input:focus,
        .adjustment select:focus,
        .table-wrapper input:focus {
          outline: none;
          border-color: #2563eb;
          background: #fff;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
        }

        label.full {
          grid-column: 1 / -1;
        }

        .table-wrapper {
          overflow-x: auto;
          border-radius: 0.75rem;
          border: 1px solid #e5e7eb;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.9rem;
        }

        th,
        td {
          padding: 0.75rem 0.5rem;
          border-bottom: 1px solid #e5e7eb;
        }

        th {
          font-weight: 600;
          text-align: left;
          color: #374151;
          background: #f9fafb;
        }

        td[data-align='right'],
        th[data-align='right'] {
          text-align: right;
        }

        td[data-align='center'],
        th[data-align='center'] {
          text-align: center;
        }

        .table-actions {
          display: flex;
          justify-content: flex-end;
          margin-top: 0.75rem;
        }

        .adjustments {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .adjustment {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr auto;
          gap: 0.75rem;
          align-items: center;
        }

        .editor-footer {
          display: flex;
          justify-content: flex-end;
        }

        .preview-wrapper {
          max-height: calc(100vh - 6rem);
          overflow: auto;
        }

        .preview {
          background: #ffffff;
          border-radius: 1rem;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.1);
          padding: 2.5rem;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          width: 840px;
          margin: 0 auto;
        }

        .preview-header {
          display: flex;
          justify-content: space-between;
          gap: 2rem;
        }

        .preview-header h2 {
          margin: 0 0 0.5rem;
          font-size: 1.5rem;
        }

        .preview-header p {
          margin: 0.25rem 0;
          color: #4b5563;
        }

        .preview-meta h3 {
          margin: 0 0 0.75rem;
          font-size: 1.4rem;
          letter-spacing: 0.05em;
        }

        .preview-meta dl {
          display: grid;
          gap: 0.5rem;
          margin: 0;
        }

        .preview-meta dt {
          font-size: 0.75rem;
          text-transform: uppercase;
          color: #6b7280;
        }

        .preview-meta dd {
          margin: 0;
          font-weight: 600;
        }

        .preview-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 1.5rem;
        }

        .preview-grid h4 {
          margin: 0 0 0.5rem;
          text-transform: uppercase;
          font-size: 0.85rem;
          letter-spacing: 0.05em;
          color: #6b7280;
        }

        .preview-grid p {
          margin: 0.25rem 0;
        }

        .preview-table th,
        .preview-table td {
          font-size: 0.85rem;
        }

        .preview-summary {
          display: flex;
          justify-content: space-between;
          gap: 2rem;
        }

        .preview-summary table {
          width: 260px;
        }

        .preview-summary th {
          background: transparent;
          text-align: left;
          font-weight: 600;
        }

        .preview-summary td {
          text-align: right;
          font-weight: 600;
        }

        .preview-summary tr {
          border-bottom: none;
        }

        .preview-summary tr + tr td,
        .preview-summary tr + tr th {
          padding-top: 0.5rem;
        }

        .preview-summary tr + tr {
          border-top: 1px solid #f3f4f6;
        }

        .preview-summary tr:first-child {
          border-top: none;
        }

        .preview-summary tr:last-child {
          border-bottom: none;
        }

        .preview-summary .grand-total th,
        .preview-summary .grand-total td {
          font-size: 1rem;
        }

        .preview-notes h4 {
          margin: 0 0 0.5rem;
          font-size: 0.85rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #6b7280;
        }

        .preview-notes p {
          margin: 0;
          white-space: pre-line;
        }

        .preview-footer {
          display: flex;
          justify-content: space-between;
          gap: 2rem;
          margin-top: 1.5rem;
        }

        .signature {
          margin-top: 2rem;
          height: 2.5rem;
          border-bottom: 1px solid #d1d5db;
        }

        @media (max-width: 1280px) {
          .layout {
            grid-template-columns: 1fr;
          }

          .preview {
            width: 100%;
          }

          .preview-wrapper {
            order: -1;
          }
        }

        @media (max-width: 768px) {
          .wrapper {
            padding: 1.5rem;
          }

          .editor {
            max-height: none;
          }

          .actions {
            width: 100%;
            justify-content: flex-start;
            flex-wrap: wrap;
          }

          .preview {
            padding: 1.5rem;
          }
        }
      `}</style>
    </main>
  );
}
