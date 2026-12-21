/** The one platform function the engine uses. Browsers, Node, Bun and Workers all have it. */
declare function structuredClone<T>(value: T): T;
