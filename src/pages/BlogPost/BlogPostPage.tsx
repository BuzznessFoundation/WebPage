import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Container } from '@/components/layout/Container'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SeoMeta } from '@/components/ui/SeoMeta'
import { allBlogPosts } from '@/data/blog'
import { nextStepForPost } from '@/data/blogNextStep'
import { formatDate } from '@/lib/formatDate'
import { renderMarkdown } from '@/lib/markdown'
import { trackContentView } from '@/lib/analytics'
import NotFoundPage from '@/pages/NotFound'

export default function BlogPostPage() {
    const { slug } = useParams<{ slug: string }>()
    const post = allBlogPosts.find((item) => item.slug === slug)

    const postSlug = post?.slug
    const postTitle = post?.title

    // El hook va antes del early return para respetar las reglas de hooks.
    useEffect(() => {
        if (!postSlug || !postTitle) return
        trackContentView('article', postSlug, postTitle)
    }, [postSlug, postTitle])

    if (!post) return <NotFoundPage />

    const nextStep = nextStepForPost(post)

    return (
        <>
            <SeoMeta path={`/blog/${post.slug}`} post={post} />

            <section className="pt-bz-2xl pb-bz-xl">
                <Container size="narrow">
                    <SectionLabel>Blog</SectionLabel>

                    <div className="flex flex-wrap items-center gap-x-bz-sm gap-y-[6px]">
                        <time
                            dateTime={post.publishedAt}
                            className="font-mono text-bz-xs text-bz-ambar uppercase tracking-[2px]"
                        >
                            {formatDate(post.publishedAt)}
                        </time>
                        {post.updatedAt && post.updatedAt !== post.publishedAt && (
                            <time
                                dateTime={post.updatedAt}
                                className="font-mono text-bz-xs text-bz-grafito uppercase tracking-[2px]"
                            >
                                Actualizado {formatDate(post.updatedAt)}
                            </time>
                        )}
                    </div>

                    <h1 className="font-display uppercase text-bz-negro leading-[0.98] text-[10vw] sm:text-bz-xl tracking-[-1px] mt-bz-sm mb-bz-md">
                        {post.title}
                    </h1>

                    <p className="font-body text-bz-lead text-bz-grafito max-w-[640px] mb-bz-md">
                        {post.excerpt}
                    </p>

                    <div className="flex flex-wrap gap-[6px] mb-bz-xl">
                        {post.tags.map((tag) => (
                            <Badge key={tag}>{tag}</Badge>
                        ))}
                    </div>

                    <article className="border-t border-bz-negro/10 pt-bz-lg">
                        {renderMarkdown(post.body)}
                    </article>

                    <section
                        aria-labelledby="next-step-title"
                        className="mt-bz-xl rounded-bz border-bz border-bz-negro bg-bz-crema p-bz-md"
                    >
                        <p className="font-mono text-bz-meta uppercase tracking-[2px] text-bz-grafito">
                            Siguiente paso
                        </p>
                        <h2
                            id="next-step-title"
                            className="mt-bz-xs font-display text-bz-lg uppercase leading-tight text-bz-negro"
                        >
                            {nextStep.title}
                        </h2>
                        <p className="mt-bz-xs max-w-[560px] font-body text-bz-sm text-bz-grafito">
                            {nextStep.description}
                        </p>
                        <div className="mt-bz-sm">
                            <Button href={nextStep.href}>{nextStep.label}</Button>
                        </div>
                    </section>

                    <div className="mt-bz-xl">
                        <Button href="/blog" variant="ghost">
                            ← Volver al blog
                        </Button>
                    </div>
                </Container>
            </section>
        </>
    )
}
