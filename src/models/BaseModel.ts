export abstract class BaseModel<T> {
  protected abstract tableName: string;

  abstract toJSON(): T;

  protected validate(data: Partial<T>): void {
    if (!data || typeof data !== "object") {
      throw new Error("Invalid data provided");
    }
  }

  protected generateId(): string {
    return crypto.randomUUID();
  }
}
