/** En julegave: til et familiemedlem (`memberId`) eller en annen person (`recipientName`). */
export interface Gift {
  id: string;
  memberId: string | null;
  recipientName: string | null;
  title: string;
  note: string | null;
  /** Pris i hele kroner, hvis den er kjent. */
  price: number | null;
  bought: boolean;
}
