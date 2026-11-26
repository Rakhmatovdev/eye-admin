import type { ImportInspection, ImportMapping } from '../api/import';
import { useLocaleStore } from '../store/localeStore';
import ImportProfiles from './ImportProfiles';

export function useImportCopy() {
  const locale = useLocaleStore(s => s.locale);
  return {
    uz: { map: 'Ustunlarni xaritalash', ignore: 'Bo‘sh = o‘tkazib yuborish', target: 'Maqsad maydon', type: 'Standart obyekt turi', classification: 'Standart maxfiylik', sheet: 'Excel varag‘i', note: 'CSV va XLSX: 5 MB, 10 000 qator. Maqsad: type, classification, source_id yoki name, phone kabi maydon. Sana kataklarini ISO matnga, formulalarni qiymatga aylantiring.', rows: 'Yaroqli qatorlar', error: 'Faylni tekshirishda xato' },
    ru: { map: 'Сопоставить столбцы', ignore: 'Пусто = пропустить', target: 'Целевое поле', type: 'Тип по умолчанию', classification: 'Классификация по умолчанию', sheet: 'Лист Excel', note: 'CSV и XLSX: 5 МБ, 10 000 строк. Поля: type, classification, source_id или name, phone. Даты преобразуйте в ISO-текст, формулы — в значения.', rows: 'Допустимые строки', error: 'Ошибка проверки файла' },
    en: { map: 'Map columns', ignore: 'Empty = skip', target: 'Target field', type: 'Default entity type', classification: 'Default classification', sheet: 'Excel sheet', note: 'CSV and XLSX: 5 MB, 10,000 rows. Targets: type, classification, source_id or properties such as name, phone. Convert dates to ISO text and formulas to values.', rows: 'Usable rows', error: 'File inspection failed' },
  }[locale];
}
export default function ImportMappingPanel({ inspection, value, onChange, onSheet, disabled }: { inspection: ImportInspection; value: ImportMapping; onChange: (value: ImportMapping) => void; onSheet: (sheet: string) => void; disabled: boolean }) {
  const copy = useImportCopy();
  const input = 'w-full rounded-lg border border-[var(--chrome-border-800)] bg-[var(--chrome-bg-950)] p-2 text-sm text-[var(--chrome-text-200)]';
  return <section className="space-y-3 min-w-0" aria-label={copy.map}>
    <p className="text-xs text-[var(--chrome-text-400)]">{copy.note}</p>
    {inspection.sheets.length > 0 && <label className="block text-sm">{copy.sheet}<select className={input} value={inspection.sheet} disabled={disabled} onChange={e => onSheet(e.target.value)}>{inspection.sheets.map(s => <option key={s}>{s}</option>)}</select></label>}
    <p className="text-sm">{copy.rows}: {inspection.total_rows}</p>
    <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm text-left"><thead><tr><th className="p-2">CSV / XLSX</th><th className="p-2">{copy.target} ({copy.ignore})</th><th className="p-2">1–5</th></tr></thead><tbody>{inspection.columns.map((c, i) => <tr key={i}><th className="p-2 font-normal">{c.name || `#${i + 1}`}</th><td className="p-2"><input aria-label={`${copy.target}: ${c.name || i + 1}`} className={`${input} min-w-[160px]`} value={value.columns[i] ?? ''} disabled={disabled} maxLength={64} pattern="[a-z][a-z0-9_]{0,63}" onChange={e => onChange({ ...value, columns: value.columns.map((target, n) => n === i ? e.target.value : target) })}/></td><td className="p-2 max-w-60 break-words">{inspection.sample_rows.map(row => row[i] || '—').join(' · ')}</td></tr>)}</tbody></table></div>
    <div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">{copy.type}<input className={input} maxLength={40} value={value.default_type} disabled={disabled} onChange={e => onChange({ ...value, default_type: e.target.value })}/></label><label className="text-sm">{copy.classification}<select className={input} value={value.default_classification} disabled={disabled} onChange={e => onChange({ ...value, default_classification: e.target.value })}><option value="">—</option>{['public', 'internal', 'confidential', 'secret'].map(v => <option key={v}>{v}</option>)}</select></label></div>
    {!!inspection.errors?.length && <ul className="text-xs text-amber-500 list-disc list-inside">{inspection.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
    <ImportProfiles inspection={inspection} mapping={value} onApply={onChange} disabled={disabled}/>
  </section>;
}
