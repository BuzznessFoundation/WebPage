export interface BlogPost {
    id: string
    title: string
    slug: string
    excerpt: string
    body: string
    publishedAt: string
    /** Última actualización editorial (ISO 8601). Si falta, se usa publishedAt. */
    updatedAt?: string
    tags: string[]
}
