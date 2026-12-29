"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import { Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  MAX_OWN_MESSAGE,
  MAX_PUBLIC_REPLY,
} from "@workspace/backend/lib/commentRules"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import { Textarea } from "@workspace/ui/components/textarea"

import { errorText } from "@/modules/shop/lib/money"
import { FormField } from "@/modules/shop/ui/components/shop-parts"

import {
  exampleComment,
  messageFor,
  parseWords,
  type CommentRule,
  type CommentsPage,
} from "../../lib/comments"
import { CommentPreview } from "./comment-preview"
import { PostPicker } from "./post-picker"
import { PostPicture } from "./post-picture"

const NO_PRODUCT = "none"

const Section = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="space-y-3.5">
    <h3 className="text-[0.9375rem] font-semibold">{title}</h3>
    {children}
  </section>
)

/** Writes a rule, or changes the one it was opened with. */
export const RuleSheet = ({
  rule,
  page,
  onClose,
}: {
  rule: CommentRule | null
  page: CommentsPage
  onClose: () => void
}) => {
  const shop = useQuery(api.private.products.getShop, {})
  const createRule = useMutation(api.private.instagramComments.createRule)
  const updateRule = useMutation(api.private.instagramComments.updateRule)
  const removeRule = useMutation(api.private.instagramComments.removeRule)

  const [isOnePost, setIsOnePost] = useState(
    rule !== null && rule.post !== null
  )
  const [post, setPost] = useState<{
    mediaId: string
    caption?: string
    permalink?: string
    imageUrl?: string | null
  } | null>(rule?.post ?? null)
  const [isChoosing, setIsChoosing] = useState(false)
  const [anyComment, setAnyComment] = useState(rule?.anyComment ?? false)
  const [asksPrice, setAsksPrice] = useState(rule?.asksPrice ?? true)
  const [words, setWords] = useState(rule?.words.join(", ") ?? "")
  const [productId, setProductId] = useState<string>(
    rule?.productId ?? NO_PRODUCT
  )
  const [message, setMessage] = useState(rule?.message ?? "")
  const [publicReply, setPublicReply] = useState(rule?.publicReply ?? "")
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)

  const product =
    shop?.products.find((item) => item._id === productId) ??
    (rule?.productId === productId ? (rule?.product ?? null) : null)
  const draft = {
    post: isOnePost ? post : null,
    anyComment,
    asksPrice,
    words: parseWords(words),
    product,
    message: message.trim() || undefined,
  }
  const example = exampleComment(draft)
  const direct = messageFor(draft, example, page)
  const missing =
    isOnePost && !post
      ? "Choose the post"
      : !anyComment && !asksPrice && draft.words.length === 0
        ? "Say which comments to answer"
        : !direct
          ? "Choose a product or write a message"
          : null

  const save = async (isEnabled: boolean) => {
    if (missing) {
      toast.error(missing)
      return
    }

    setIsSaving(true)

    const fields = {
      post: draft.post
        ? {
            mediaId: draft.post.mediaId,
            caption: draft.post.caption,
            permalink: draft.post.permalink,
          }
        : null,
      anyComment,
      asksPrice,
      words: draft.words,
      productId: product?._id,
      message: draft.message,
      publicReply: publicReply.trim() || undefined,
    }

    try {
      if (rule) {
        await updateRule({ ruleId: rule._id, ...fields })
      } else {
        await createRule({ ...fields, isEnabled })
      }

      toast.success(rule || !isEnabled ? "Saved" : "The rule is on")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  const deleteRule = async () => {
    if (!rule) return

    try {
      await removeRule({ ruleId: rule._id })
      toast.success("Rule deleted")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't delete the rule. Try again."))
    }
  }

  // A new rule goes on with this button only when it can really answer.
  const switchesOn = !rule && page.instagram !== null

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[520px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            {rule ? "Edit rule" : "New rule"}
          </SheetTitle>
          <SheetDescription>
            Which comment to answer, and what to write.
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            void save(switchesOn)
          }}
        >
          <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-5 py-4">
            <Section title="Under which post">
              <Tabs
                onValueChange={(value) => {
                  setIsOnePost(value === "one")
                  setIsChoosing(value === "one" && !post)
                }}
                value={isOnePost ? "one" : "every"}
              >
                <TabsList aria-label="Under which post">
                  <TabsTrigger className="px-3" value="every">
                    Every post
                  </TabsTrigger>
                  <TabsTrigger className="px-3" value="one">
                    One post
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {!isOnePost ? null : !page.instagram ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <span>
                    Your posts show up here once Instagram is connected.
                  </span>{" "}
                  <Link
                    className="font-medium text-[var(--brand-ink)] hover:underline"
                    href="/integrations"
                  >
                    Connect Instagram
                  </Link>
                </p>
              ) : isChoosing ? (
                <PostPicker
                  chosen={post ? [post.mediaId] : []}
                  onToggle={(item) => {
                    setPost({
                      mediaId: item.id,
                      caption: item.caption,
                      permalink: item.permalink,
                      imageUrl: item.imageUrl,
                    })
                    setIsChoosing(false)
                  }}
                />
              ) : (
                <div className="flex items-center gap-3">
                  <PostPicture url={post?.imageUrl} />
                  <Button
                    onClick={() => setIsChoosing(true)}
                    size="sm"
                    type="button"
                    variant="secondary"
                  >
                    Choose another post
                  </Button>
                </div>
              )}
            </Section>

            <Section title="Which comments">
              <Tabs
                onValueChange={(value) => setAnyComment(value === "any")}
                value={anyComment ? "any" : "words"}
              >
                <TabsList aria-label="Which comments">
                  <TabsTrigger className="px-3" value="words">
                    Certain words
                  </TabsTrigger>
                  <TabsTrigger className="px-3" value="any">
                    Any comment
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {anyComment ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Even “beautiful” or a heart gets your message. Better for a
                  giveaway than for every day.
                </p>
              ) : (
                <>
                  <label
                    className="flex items-start gap-3"
                    htmlFor="rule-price"
                  >
                    <Checkbox
                      checked={asksPrice}
                      className="mt-0.5"
                      id="rule-price"
                      onCheckedChange={(checked) =>
                        setAsksPrice(checked === true)
                      }
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        They ask the price
                      </span>
                      <span
                        className="mt-0.5 block text-xs leading-relaxed text-muted-foreground"
                        translate="no"
                      >
                        narxi, nechpul, qancha, +, нархи, цена, сколько
                      </span>
                    </span>
                  </label>
                  <FormField
                    hint="Separate them with commas. Latin or Cyrillic, both are understood."
                    id="rule-words"
                    label="Other words"
                  >
                    <Input
                      autoComplete="off"
                      id="rule-words"
                      onChange={(event) => setWords(event.target.value)}
                      placeholder="katalog, optom, razmer"
                      translate="no"
                      value={words}
                    />
                  </FormField>
                </>
              )}
            </Section>

            <Section title="What we write in Direct">
              <FormField
                hint="We write its name, price and the sizes you have at that moment."
                id="rule-product"
                label="About a product"
              >
                <Select onValueChange={setProductId} value={productId}>
                  <SelectTrigger className="h-9! w-full" id="rule-product">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value={NO_PRODUCT}>No product</SelectItem>
                    {(shop?.products ?? [])
                      .filter((item) => item.isActive || item._id === productId)
                      .map((item) => (
                        <SelectItem
                          key={item._id}
                          translate="no"
                          value={item._id}
                        >
                          {item.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                hint={
                  product
                    ? "It goes after the price. You can leave it empty."
                    : "It is sent exactly as you write it. A question works best: once they answer, your assistant carries on."
                }
                id="rule-message"
                label="Your own words"
              >
                <Textarea
                  id="rule-message"
                  maxLength={MAX_OWN_MESSAGE}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={3}
                  value={message}
                />
              </FormField>
            </Section>

            <Section title="Under the comment">
              <FormField
                hint="Everyone sees it. Leave it empty to answer in Direct only."
                id="rule-reply"
                label="Short reply"
              >
                <Input
                  autoComplete="off"
                  id="rule-reply"
                  maxLength={MAX_PUBLIC_REPLY}
                  onChange={(event) => setPublicReply(event.target.value)}
                  placeholder="Narxini Directga yozdik"
                  translate="no"
                  value={publicReply}
                />
              </FormField>
            </Section>

            <section className="border-t border-[var(--console-hairline-soft)] pt-6">
              <h3 className="mb-4 text-[0.9375rem] font-semibold">
                How it looks
              </h3>
              <CommentPreview
                comment={example}
                direct={direct}
                post={draft.post}
                publicReply={publicReply.trim()}
                shopName={page.instagram?.username ?? "sizning_dokoningiz"}
              >
                {direct ? null : (
                  <p className="text-sm text-muted-foreground">
                    Choose a product or write a message
                  </p>
                )}
              </CommentPreview>
            </section>
          </div>

          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving} type="submit">
              {isSaving ? "Saving…" : switchesOn ? "Switch on" : "Save"}
            </Button>
            {switchesOn ? (
              <Button
                disabled={isSaving}
                onClick={() => void save(false)}
                type="button"
                variant="ghost"
              >
                Save, but keep it off
              </Button>
            ) : (
              <Button onClick={onClose} type="button" variant="ghost">
                Cancel
              </Button>
            )}
            {rule ? (
              <Button
                aria-label="Delete rule"
                className="ml-auto text-muted-foreground hover:text-destructive"
                onClick={() => setIsConfirmingDelete(true)}
                size="icon-lg"
                type="button"
                variant="ghost"
              >
                <Trash2Icon />
              </Button>
            ) : null}
          </div>
        </form>

        <AlertDialog
          onOpenChange={setIsConfirmingDelete}
          open={isConfirmingDelete}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this rule?</AlertDialogTitle>
              <AlertDialogDescription>
                It stops answering comments right away. Messages already sent
                stay in Direct.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction onClick={deleteRule} variant="destructive">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
