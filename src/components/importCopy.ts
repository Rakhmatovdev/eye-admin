import { useLocaleStore } from '../store/localeStore';

export function useImportCopy() {
  const locale = useLocaleStore(s => s.locale);
  return {
    uz: { map: 'Ustunlarni xaritalash', ignore: 'Bo‘sh = o‘tkazib yubirish', target: 'Maqsad maydon', type: 'Standart obyekt turi', classification: 'Standart maxfiylik', sheet: 'Excel varag‘i', note: 'CSV va XLSX: 5 MB, 10 000 qator. Maqsad: type, classification, source_id yoki name, phone kabi maydon. Sana kataklarini ISO matnga, formulalarni qiymatga aylantiring.', rows: 'Yaroqli qatorlar', error: 'Faylni tekshirishda xato' },
    ru: { map: 'Сопоставить столбцы', ignore: 'Пусто = пропустить', target: 'Целевое поле', type: 'Тип по умолчанию', classification: 'Классификация по умолчанию', sheet: 'Лист Excel', note: 'CSV и XLSX: 5 МБ, 10 000 строк. Поля: type, classification, source_id или name, phone. Даты преобразуйте в ISO-текст, формулы — в значения.', rows: 'Допустимые строки', error: 'Ошибка проверки файла' },
    en: { map: 'Map columns', ignore: 'Empty = skip', target: 'Target field', type: 'Default entity type', classification: 'Default classification', sheet: 'Excel sheet', note: 'CSV and XLSX: 5 MB, 10,000 rows. Targets: type, classification, source_id or properties such as name, phone. Convert dates to ISO text and formulas to values.', rows: 'Usable rows', error: 'File inspection failed' },
  }[locale];
}
