import { PostPicture } from "./post-picture"

/**
 * The two places a customer sees us, one under the other: the reply below
 * their comment, then the message waiting in Direct.
 */
export const CommentPreview = ({
  shopName,
  post,
  comment,
  publicReply,
  direct,
  children,
}: {
  shopName: string
  post?: { imageUrl?: string | null; caption?: string } | null
  comment: string
  publicReply?: string
  /** Null when nothing is sent; `children` then says why. */
  direct: string | null
  children?: React.ReactNode
}) => (
  <div className="space-y-6">
    <div className="space-y-3.5">
      {post ? (
        <div className="flex items-center gap-3">
          <PostPicture className="size-14" url={post.imageUrl} />
          <p
            className="line-clamp-2 min-w-0 text-[0.8125rem] leading-snug text-muted-foreground"
            translate="no"
          >
            {post.caption}
          </p>
        </div>
      ) : null}
      <div className="comments-line">
        <span aria-hidden className="comments-face" data-from="customer">
          M
        </span>
        <p className="comments-text self-center" translate="no">
          <span className="mr-1.5 font-semibold">malika</span>
          {comment || "…"}
        </p>
      </div>
      {publicReply && direct ? (
        <div className="comments-line" data-reply="">
          <span
            aria-hidden
            className="comments-face text-[0.6875rem]!"
            data-from="shop"
          >
            {shopName.charAt(0)}
          </span>
          <p className="comments-text self-center" translate="no">
            <span className="mr-1.5 font-semibold">{shopName}</span>
            {publicReply}
          </p>
        </div>
      ) : null}
    </div>

    {direct ? (
      <div>
        <p className="mb-2.5 text-[0.8125rem] text-muted-foreground">
          And this arrives in Direct:
        </p>
        <p className="comments-direct w-fit" translate="no">
          {direct}
        </p>
      </div>
    ) : null}
    {children}
  </div>
)
