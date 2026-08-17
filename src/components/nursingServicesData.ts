export interface NursingServiceData {
  no: number;
  name: string;
  price: number;
}

export const NURSING_SERVICES_REFERENCE: NursingServiceData[] = [
  { no: 1, name: "جلسة تنفس", price: 50 },
  { no: 2, name: "تركيب محلول", price: 100 },
  { no: 3, name: "تركيب كانيولا", price: 30 },
  { no: 4, name: "تقديم خدمات أخرى", price: 0 },
];
