export interface DatabaseConnection {
  id: string;
  name: string;
  type: "duckdb" | "sqlite";
  path: string;
  createdAt: Date;
}

export interface DatabaseTable {
  name: string;
  columns: TableColumn[];
  rowCount?: number;
}

export interface TableColumn {
  name: string;
  type: string;
  nullable: boolean;
}
