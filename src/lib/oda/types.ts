// Felles typer for Oda. Data kommer fra Odas offisielle MCP-server (oda.com/mcp), se README → Oda.

export const ODA_MCP_URL = "https://oda.com/mcp";

export interface OdaProduct {
  id: number;
  name: string;
  /** F.eks. «0,1% fett, 1 l» */
  extra: string;
  brand: string | null;
  price: number | null;
  unitPrice: string | null;
  available: boolean;
  imageUrl: string | null;
}

export interface CartSummary {
  itemCount: number;
  total: string | null;
  /** Lenke til handlekurven hos Oda, der familien ser over og betaler. */
  url: string | null;
}

export class OdaError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "network" | "unexpected" = "unexpected"
  ) {
    super(message);
  }
}

/** Det agenten og handlingene trenger fra Oda. */
export interface OdaApi {
  search(query: string, limit?: number): Promise<OdaProduct[]>;
  /** Flere søk på én gang (Oda tar opptil 10 per kall). Samme rekkefølge som `queries`. */
  searchMany(queries: string[], limit?: number): Promise<OdaProduct[][]>;
  frequentProducts(): Promise<{ id: number; name: string; timesBought: number }[]>;
  addToCart(items: { productId: number; quantity: number }[]): Promise<CartSummary>;
  cart(): Promise<CartSummary>;
}
