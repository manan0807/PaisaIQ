import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  RotateCcw,
  ScanLine,
  Upload,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext.jsx';
import { createSampleReceiptBlob, runReceiptOCR } from '../services/ocrService.js';
import { detectPotentialDuplicate, parseReceiptText } from '../services/receiptParserService.js';
import { validateExpenseInput } from '../services/financeCalculations.js';
import { formatCurrency, formatDate, getTodayISO } from '../utils/formatters.js';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { ProgressBar } from '../components/common/ProgressBar.jsx';

export function ScannerPage() {
  const { state, addExpense, saveMerchantPreference } = useFinance();
  const currency = state.settings?.currency || 'INR';

  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [previewUrl, setPreviewUrl] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState({ status: '', progressPercent: 0 });
  const [ocrError, setOcrError] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [ocrConfidence, setOcrConfidence] = useState(null);
  const [hasScanned, setHasScanned] = useState(false);
  const [warnings, setWarnings] = useState([]);
  const [items, setItems] = useState([]);

  // Editable confirmation form fields
  const [description, setDescription] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [categoryId, setCategoryId] = useState('others');
  const [fieldOrigin, setFieldOrigin] = useState({
    merchant: 'missing',
    amount: 'missing',
    date: 'missing',
    category: 'missing',
  });
  const [formErrors, setFormErrors] = useState({});
  const [duplicateMatch, setDuplicateMatch] = useState(null);
  const [savedBanner, setSavedBanner] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const categoryById = useMemo(
    () => Object.fromEntries(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );

  const processReceiptSource = async (fileOrBlob) => {
    if (!fileOrBlob) return;

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(fileOrBlob);
    setPreviewUrl(nextUrl);

    setIsScanning(true);
    setOcrError('');
    setSavedBanner('');
    setDuplicateMatch(null);
    setFormErrors({});
    setOcrProgress({ status: 'Initializing OCR engine...', progressPercent: 5 });

    try {
      const { text, confidence } = await runReceiptOCR(fileOrBlob, setOcrProgress);
      setRawOcrText(text);
      setOcrConfidence(confidence);

      const parsed = parseReceiptText(text, {
        keywordRules: state.keywordRules,
        merchantPreferences: state.merchantPreferences,
        categories: state.categories,
      });

      const nextWarnings = [...parsed.warnings];
      if (confidence > 0 && confidence < 45) {
        nextWarnings.unshift(
          `OCR confidence is low (${confidence}%). Please carefully verify all extracted numbers.`
        );
      }
      if (!parsed.isReadable) {
        nextWarnings.unshift(
          'Receipt was hard to read automatically. You can still enter the details manually below.'
        );
      }

      setWarnings(nextWarnings);
      setItems(parsed.items || []);
      setMerchant(parsed.merchant || '');
      setDescription(parsed.description || '');
      setAmount(parsed.amount !== null ? String(parsed.amount) : '');
      setDate(parsed.date || getTodayISO());
      setCategoryId(parsed.categorySuggestion?.categoryId || 'others');

      setFieldOrigin({
        merchant: parsed.merchant ? 'ocr' : 'missing',
        amount: parsed.amount !== null ? 'ocr' : 'missing',
        date: parsed.dateFoundInReceipt ? 'ocr' : 'missing',
        category:
          parsed.categorySuggestion?.confidence === 'low' ? 'missing' : 'ocr',
      });

      setHasScanned(true);
    } catch (error) {
      setOcrError(error.message);
      setHasScanned(true);
      setWarnings(['OCR failed — you can enter the receipt details manually below.']);
      setDescription('Receipt Expense');
      setMerchant('');
      setAmount('');
      setDate(getTodayISO());
      setCategoryId('others');
      setFieldOrigin({
        merchant: 'missing',
        amount: 'missing',
        date: 'missing',
        category: 'missing',
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setOcrError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    processReceiptSource(file);
    event.target.value = '';
  };

  const handleRunSampleReceipt = async () => {
    try {
      const today = new Date();
      const dd = String(today.getDate()).padStart(2, '0');
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const yyyy = today.getFullYear();
      const blob = await createSampleReceiptBlob(`${dd}/${mm}/${yyyy}`);
      await processReceiptSource(blob);
    } catch (error) {
      setOcrError(error.message);
    }
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setHasScanned(false);
    setRawOcrText('');
    setOcrConfidence(null);
    setWarnings([]);
    setItems([]);
    setOcrError('');
    setDuplicateMatch(null);
    setSavedBanner('');
    setFormErrors({});
  };

  const saveVerifiedExpense = (ignoreDuplicate = false) => {
    const validation = validateExpenseInput({
      description,
      merchant,
      amount,
      date,
      categoryId,
    });

    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    if (!ignoreDuplicate) {
      const duplicate = detectPotentialDuplicate(validation.normalized, state.expenses);
      if (duplicate) {
        setDuplicateMatch(duplicate);
        return;
      }
    }

    addExpense({
      ...validation.normalized,
      source: 'ocr',
      confidence: fieldOrigin.category === 'user' ? 'high' : 'medium',
      items: items.length > 0 ? items : undefined,
    });

    if (merchant.trim()) {
      saveMerchantPreference(merchant, categoryId);
    }

    setDuplicateMatch(null);
    setSavedBanner(
      `Saved ${validation.normalized.description} (${formatCurrency(
        validation.normalized.amount,
        currency
      )}) to Transactions.`
    );
    setHasScanned(false);
    setItems([]);
    setRawOcrText('');
  };

  const renderOriginBadge = (origin) => {
    if (origin === 'user') return <Badge tone="success">User Confirmed</Badge>;
    if (origin === 'ocr') return <Badge tone="info">OCR Extracted</Badge>;
    return <Badge tone="warning">Needs Input</Badge>;
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Receipt Scanner</h1>
          <p className="page-subtitle">
            Scan receipts locally in your browser with Tesseract.js OCR and review before saving
          </p>
        </div>
        {hasScanned && (
          <Button variant="secondary" size="sm" onClick={handleReset}>
            <RotateCcw size={14} /> Scan Another
          </Button>
        )}
      </header>

      {savedBanner && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--status-success-soft)',
            color: 'var(--status-success)',
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Upload / Camera Capture Card */}
      <Card
        title="1. Capture or Upload Receipt"
        subtitle="Images stay on your device — OCR runs directly in your browser"
      >
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelected}
          style={{ display: 'none' }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelected}
          style={{ display: 'none' }}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Button
            variant="primary"
            disabled={isScanning}
            onClick={() => uploadInputRef.current?.click()}
          >
            <Upload size={16} />
            Upload Receipt Image
          </Button>

          <Button
            variant="secondary"
            disabled={isScanning}
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera size={16} />
            Take Photo (Camera)
          </Button>

          <Button
            variant="ghost"
            disabled={isScanning}
            onClick={handleRunSampleReceipt}
          >
            <ScanLine size={16} />
            Try Sample Receipt (OCR Demo)
          </Button>
        </div>

        {isScanning && (
          <div style={{ marginTop: 18, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
              <span>{ocrProgress.status}</span>
              <strong className="tabular-nums">{ocrProgress.progressPercent}%</strong>
            </div>
            <ProgressBar
              value={ocrProgress.progressPercent}
              tone="healthy"
              label="Receipt OCR progress"
            />
          </div>
        )}

        {ocrError && (
          <div
            role="alert"
            style={{
              marginTop: 14,
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--status-danger-soft)',
              color: 'var(--status-danger)',
              fontSize: '0.88rem',
            }}
          >
            {ocrError}
          </div>
        )}
      </Card>

      {/* Preview & Editable Review Form */}
      {hasScanned && (
        <div className="grid-2">
          {/* Left: Receipt Preview + Extracted Items + Raw OCR Text */}
          <div style={{ display: 'grid', gap: 16 }}>
            <Card
              title="Receipt Preview"
              subtitle={
                ocrConfidence !== null
                  ? `Tesseract mean confidence: ${ocrConfidence}%`
                  : 'Manual fallback'
              }
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Uploaded receipt preview"
                  style={{
                    width: '100%',
                    maxHeight: 340,
                    objectFit: 'contain',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: '#ffffff',
                  }}
                />
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)' }}>
                  <ImageIcon size={18} />
                  <span>No image preview</span>
                </div>
              )}

              {items.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 8 }}>
                    Detected Line Items ({items.length})
                  </h3>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {items.map((item, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.84rem',
                          padding: '6px 10px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--bg-app)',
                        }}
                      >
                        <span>{item.name}</span>
                        <strong className="tabular-nums">
                          {formatCurrency(item.price, currency)}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {rawOcrText && (
                <details style={{ marginTop: 14 }}>
                  <summary
                    style={{
                      cursor: 'pointer',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <FileText size={14} /> View Raw OCR Text
                  </summary>
                  <pre
                    style={{
                      marginTop: 8,
                      padding: 10,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-app)',
                      border: '1px solid var(--border-subtle)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.76rem',
                      whiteSpace: 'pre-wrap',
                      maxHeight: 200,
                      overflowY: 'auto',
                    }}
                  >
                    {rawOcrText}
                  </pre>
                </details>
              )}
            </Card>
          </div>

          {/* Right: Editable Confirmation Form */}
          <Card
            title="2. Review &amp; Confirm Before Saving"
            subtitle="Correct any OCR mistakes — badges distinguish OCR values from your edits"
          >
            {warnings.length > 0 && (
              <div
                style={{
                  marginBottom: 14,
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--status-warning-soft)',
                  display: 'grid',
                  gap: 6,
                  fontSize: '0.84rem',
                }}
              >
                {warnings.map((warn, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <AlertTriangle
                      size={15}
                      style={{ color: 'var(--status-warning)', flexShrink: 0, marginTop: 2 }}
                    />
                    <span>{warn}</span>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveVerifiedExpense(false);
              }}
              noValidate
              style={{ display: 'grid', gap: 14 }}
            >
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="ocr-merchant" className="form-label">
                    Merchant Name
                  </label>
                  {renderOriginBadge(fieldOrigin.merchant)}
                </div>
                <input
                  id="ocr-merchant"
                  type="text"
                  className="form-input"
                  value={merchant}
                  onChange={(e) => {
                    setMerchant(e.target.value);
                    setFieldOrigin((p) => ({ ...p, merchant: 'user' }));
                  }}
                />
              </div>

              <div className="form-group">
                <label htmlFor="ocr-desc" className="form-label">
                  Description *
                </label>
                <input
                  id="ocr-desc"
                  type="text"
                  className="form-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                {formErrors.description && (
                  <span className="form-error">{formErrors.description}</span>
                )}
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="ocr-amount" className="form-label">
                      Total ({currency}) *
                    </label>
                    {renderOriginBadge(fieldOrigin.amount)}
                  </div>
                  <input
                    id="ocr-amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    className="form-input tabular-nums"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setFieldOrigin((p) => ({ ...p, amount: 'user' }));
                      setDuplicateMatch(null);
                    }}
                  />
                  {formErrors.amount && <span className="form-error">{formErrors.amount}</span>}
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="ocr-date" className="form-label">
                      Date *
                    </label>
                    {renderOriginBadge(fieldOrigin.date)}
                  </div>
                  <input
                    id="ocr-date"
                    type="date"
                    className="form-input"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setFieldOrigin((p) => ({ ...p, date: 'user' }));
                      setDuplicateMatch(null);
                    }}
                  />
                  {formErrors.date && <span className="form-error">{formErrors.date}</span>}
                </div>
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="ocr-category" className="form-label">
                    Category *
                  </label>
                  {renderOriginBadge(fieldOrigin.category)}
                </div>
                <select
                  id="ocr-category"
                  className="form-select"
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setFieldOrigin((p) => ({ ...p, category: 'user' }));
                  }}
                >
                  {state.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Duplicate Warning */}
              {duplicateMatch && (
                <div
                  role="alert"
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--status-warning)',
                    backgroundColor: 'var(--status-warning-soft)',
                    display: 'grid',
                    gap: 8,
                    fontSize: '0.86rem',
                  }}
                >
                  <strong>Possible Duplicate Receipt Detected</strong>
                  <span>
                    An existing expense matches this date &amp; amount:{' '}
                    <strong>{duplicateMatch.description}</strong> (
                    {formatCurrency(duplicateMatch.amount, currency)} on{' '}
                    {formatDate(duplicateMatch.date)} ·{' '}
                    {categoryById[duplicateMatch.categoryId]?.name || 'Others'}).
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => saveVerifiedExpense(true)}
                    >
                      Save Anyway
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setDuplicateMatch(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <Button variant="secondary" onClick={handleReset}>
                  Discard
                </Button>
                <Button type="submit" variant="primary">
                  <CheckCircle2 size={16} />
                  Confirm &amp; Save Expense
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
