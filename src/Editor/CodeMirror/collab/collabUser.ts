export interface CollabUser {
  id: string
  color: string;
  last?: number;
  name: string;
  uid?: string;
  v: number;
  selection?: {
    main: number;
    ranges: {
      anchor: number;
      head: number;
    }[];
  };
}