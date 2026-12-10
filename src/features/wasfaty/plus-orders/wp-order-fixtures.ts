/**
 * Test-only: the Wasfaty+ order console's answers as BackOffice 5049's doors send them (`WpOrderConsoleModels.cs`,
 * camelCase): a search matching two orders of one patient by national id, and one order's detail with a line whose
 * second trade drug is the selected one, and a rejected line with no trade drug. Not imported by app code.
 */
export const FULL_NATIONAL_ID = '1023456789'
export const MASKED_NATIONAL_ID = '1•••••6789'

export const SEARCH_WIRE = {
  searchedBy: ['OrderNo', 'OrderId', 'ErxReference', 'NationalId'],
  orders: [
    {
      orderId: 'T3JkZXIvMjAy+Nw==',
      orderNo: 'WP-100772',
      createdTime: '2026-12-08T14:05:00',
      storeCode: 'P101',
      orderStatus: 'Allocated',
      patientName: 'Sara Al-Qahtani',
      maskedNationalId: MASKED_NATIONAL_ID,
      matchedBy: ['NationalId'],
    },
    {
      orderId: 'T3JkZXIvMTk5',
      orderNo: 'WP-100501',
      createdTime: '2026-11-20T09:30:00',
      storeCode: 'P204',
      orderStatus: 'PickedUp',
      patientName: 'Sara Al-Qahtani',
      maskedNationalId: MASKED_NATIONAL_ID,
      matchedBy: ['NationalId'],
    },
  ],
  isTruncated: false,
}

export const NOTHING_WIRE = { searchedBy: ['OrderNo', 'OrderId', 'ErxReference', 'NationalId'], orders: [], isTruncated: false }

export const DETAIL_WIRE = {
  orderId: 'T3JkZXIvMjAy+Nw==',
  orderNo: 'WP-100772',
  vendorId: 'V-77',
  branchLicense: 'LIC-55021',
  branchDivision: 'Central',
  storeCode: 'P101',
  erxReference: 'REF-555',
  patientName: 'Sara Al-Qahtani',
  maskedNationalId: MASKED_NATIONAL_ID,
  // 🚩 A (wrong) answer that leaked the full id: the reader must keep none of it.
  nationalId: FULL_NATIONAL_ID,
  isPickup: false,
  deliveryDate: '2026-12-09',
  deliveryTimeSlotId: 'SLOT-3',
  deliveryTimeSlotStartTime: '15:00',
  deliveryTimeSlotEndTime: '18:00',
  orderStatus: 'Allocated',
  materialStatus: 'Available',
  responseType: 'Partial',
  userId: 'E1001',
  isAllocated: true,
  isActiveInStore: true,
  isSubmitted: false,
  isPickedConfirmed: false,
  isCancelled: false,
  isStoreClosed: false,
  isAuthResponseReceived: true,
  createdTime: '2026-12-08T14:05:00',
  allocatedTime: '2026-12-08T14:06:00',
  processTime: '2026-12-08T14:07:00',
  statusUpdateTime: null,
  responseTime: null,
  submissionTime: null,
  pickupConfirmationTime: null,
  cancellationTime: null,
  authResponseReceivedTime: '2026-12-08T14:20:00',
  lines: [
    {
      activityId: 'ACT-1',
      genericCode: 'GEN-METF-500',
      instructions: 'One tablet twice daily',
      arabicInstructions: 'قرص مرتين يوميا',
      duration: '30',
      refills: 2,
      selectedDrugCode: 'TD-GLUCO',
      selectedMaterialNumber: '100201',
      selectedQuantity: 2,
      wasfatyPrice: 18.5,
      materialStatus: 'Available',
      activityStatus: 'Approved',
      rejectionReason: '',
      tradeDrugs: [
        { code: 'TD-METF', name: 'Metformin Generic 500', quantity: 2, stockQty: 0, materialNumber: '100200', wasfatyCode: 'W-1', wasfatyPrice: 12.25, materialStatus: 'OutOfStock', isSelected: false },
        { code: 'TD-GLUCO', name: 'Glucophage 500', quantity: 2, stockQty: 14, materialNumber: '100201', wasfatyCode: 'W-2', wasfatyPrice: 18.5, materialStatus: 'Available', isSelected: true },
      ],
    },
    {
      activityId: 'ACT-2',
      genericCode: 'GEN-PARA-500',
      instructions: 'When needed',
      arabicInstructions: '',
      duration: '5',
      refills: 0,
      selectedDrugCode: '',
      selectedMaterialNumber: '',
      selectedQuantity: 0,
      wasfatyPrice: 0,
      materialStatus: 'NotAvailable',
      activityStatus: 'Rejected',
      rejectionReason: 'Not covered by the payer',
      tradeDrugs: [],
    },
  ],
}

/** Oms 1073 — the reveal's answer (BackOffice 5052 `WpOrderPatientDetails`): the patient in full, the reveal's time. */
export const REVEAL_WIRE = {
  orderId: 'T3JkZXIvMjAy+Nw==',
  orderNo: 'WP-100772',
  patientName: 'Sara Al-Qahtani',
  nationalId: FULL_NATIONAL_ID,
  dateOfBirth: '1988-04-17',
  bloodGroup: 'O+',
  addressLine1: '6904 Anas Ibn Malik',
  addressLine2: 'Building 3',
  area: 'Al Malqa',
  city: 'Riyadh',
  latitude: 24.774265,
  longitude: 46.738586,
  revealedAt: '2026-12-10T09:15:00',
}

/** Oms 1073 — one page of a store's list (BackOffice 5053 `WpOrderListResult`), newest first, the id masked. */
export const LIST_WIRE = {
  orders: [
    { ...SEARCH_WIRE.orders[0], matchedBy: [] },
    { ...SEARCH_WIRE.orders[1], storeCode: 'P101', matchedBy: [] },
  ],
  page: 2,
  pageSize: 50,
  totalCount: 52,
  hasMore: false,
}
