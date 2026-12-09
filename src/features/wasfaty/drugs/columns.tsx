import type { TFunction } from 'i18next'
import type { ColDef } from 'ag-grid-community'
import type { WasfatyDrugRow } from '@/core/models/wasfaty-drugs'
import type { ExportColumn } from '@/core/wasfaty/export'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'

const n = (v: number | null) => (v === null ? '' : String(v))

/**
 * The drug list's columns (WPF `WasfatyItemMaster`'s grid: every column of `dbo.WasfatyItemView`), the state first. The
 * grid and the Excel file read the same text.
 */
export const drugColumns = (t: TFunction): readonly ExportColumn<WasfatyDrugRow>[] => {
  const yesNo = (v: boolean | null) => (v === null ? '' : t(v ? 'value.yes' : 'value.no'))
  return [
    { key: 'drugId', text: (r) => String(r.drugId) },
    { key: 'itemNumber', text: (r) => r.itemNumber },
    { key: 'blocked', text: (r) => yesNo(r.blocked) },
    { key: 'needReview', text: (r) => yesNo(r.needReview) },
    { key: 'tradeName', text: (r) => r.tradeName },
    { key: 'genericName', text: (r) => r.genericName },
    { key: 'genericCode', text: (r) => r.genericCode },
    { key: 'description', text: (r) => r.description },
    { key: 'strength', text: (r) => r.strength },
    { key: 'dosageForm', text: (r) => r.dosageForm },
    { key: 'packageType', text: (r) => r.packageType },
    { key: 'packageSize', text: (r) => r.packageSize },
    { key: 'price', text: (r) => n(r.price) },
    { key: 'unitPrice', text: (r) => n(r.unitPrice) },
    { key: 'sfdaCode', text: (r) => r.sfdaCode },
    { key: 'wasfatyDrugCode', text: (r) => r.wasfatyDrugCode },
    { key: 'ingredients', text: (r) => r.ingredients },
    { key: 'company', text: (r) => r.company },
    { key: 'regOwner', text: (r) => r.regOwner },
    { key: 'region', text: (r) => r.region },
    { key: 'unitType', text: (r) => r.unitType },
    { key: 'unitTypeId', text: (r) => n(r.unitTypeId) },
    { key: 'granularUnit', text: (r) => n(r.granularUnit) },
    { key: 'dosageUnit', text: (r) => r.dosageUnit },
    { key: 'dosageUnitId', text: (r) => n(r.dosageUnitId) },
    { key: 'packageVolume', text: (r) => n(r.packageVolume) },
    { key: 'roaCode', text: (r) => r.roaCode },
    { key: 'routeOfAdmin', text: (r) => r.routeOfAdmin },
    { key: 'division', text: (r) => r.division },
    { key: 'isDelivery', text: (r) => yesNo(r.isDelivery) },
    { key: 'maxRefill', text: (r) => r.maxRefill },
    { key: 'discontinueDate', text: (r) => r.discontinueDate },
  ]
}

/** The search and the state filter are the page's (so the count and the Excel file read the same rows). */
export const DRUG_DEFAULT_COL_DEF: ColDef<WasfatyDrugRow> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  filter: false,
  suppressHeaderMenuButton: true,
}

const WIDE = new Set(['tradeName', 'genericName', 'description', 'ingredients', 'company', 'regOwner'])

export function drugColumnDefs(t: TFunction): ColDef<WasfatyDrugRow>[] {
  return drugColumns(t).map(
    (c): ColDef<WasfatyDrugRow> => ({
      colId: c.key,
      headerName: t(`col.${c.key}`),
      valueGetter: (p) => (p.data ? c.text(p.data) : ''),
      width: WIDE.has(c.key) ? 220 : c.key === 'drugId' || c.key === 'blocked' || c.key === 'needReview' ? 110 : 130,
      pinned: c.key === 'drugId' || c.key === 'itemNumber' ? 'left' : undefined,
    }),
  )
}
