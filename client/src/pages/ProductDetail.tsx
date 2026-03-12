import { useParams, Link } from "wouter";
import { Layout } from "@/components/Layout";
import { useProduct, useProductReviewsBySlug, useCanReview, useCreateReview } from "@/hooks/use-shop";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { formatPHP } from "@/lib/utils";
import { ShoppingCart, Star, Package, ShieldCheck, RefreshCw, ChevronLeft, ChevronRight, Store } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { FadeIn, FadeInViewport, FadeInStaggerViewport, FadeInItem } from "@/components/FadeIn";

export default function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { data: product, isLoading } = useProduct(slug || "");
  const { addItem } = useCart();
  const { toast } = useToast();
  const { user } = useAuth();
  const createReview = useCreateReview();

  const [quantity, setQuantity] = useState(1);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewPage, setReviewPage] = useState(1);

  const { data: reviewsData, isLoading: reviewsLoading } = useProductReviewsBySlug(slug || "", reviewPage);
  const { data: canReviewData } = useCanReview(product?.id);

  if (isLoading) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 py-12 animate-pulse">
          <div className="flex flex-col md:flex-row gap-12">
            <div className="w-full md:w-1/2 aspect-square bg-secondary rounded-3xl" />
            <div className="w-full md:w-1/2 space-y-6 pt-8">
              <div className="h-12 w-3/4 bg-secondary rounded" />
              <div className="h-8 w-1/4 bg-secondary rounded" />
              <div className="h-32 w-full bg-secondary rounded" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!product) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 py-32 text-center">
          <h1 className="text-4xl font-display font-bold mb-4">Product Not Found</h1>
          <p className="text-muted-foreground">The product you're looking for doesn't exist.</p>
        </div>
      </Layout>
    );
  }

  const handleAddToCart = () => {
    if (product.stock >= quantity) {
      addItem(product, quantity);
      toast({ title: "Added to cart", description: `${quantity}x ${product.name} added to your cart.` });
    }
  };

  const submitReview = async () => {
    if (!reviewComment.trim()) return;
    try {
      await createReview.mutateAsync({ productId: product.id, rating: reviewRating, comment: reviewComment });
      setReviewComment("");
      setReviewPage(1);
      toast({ title: "Review submitted!" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const reviews = reviewsData?.reviews || [];
  const totalPages = reviewsData?.totalPages || 1;
  const totalReviews = reviewsData?.total || 0;

  const canReview = canReviewData?.canReview;
  const alreadyReviewed = canReviewData?.alreadyReviewed;

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
        <div className="flex flex-col lg:flex-row gap-12 lg:gap-20 mb-20">
          
          {/* Image */}
          <FadeIn delay={0} className="w-full lg:w-1/2">
            <div className="aspect-square bg-secondary rounded-3xl overflow-hidden border border-border/50 relative flex items-center justify-center">
              {product.imageUrl ? (
                <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <div className="text-muted-foreground/30 font-display font-bold text-4xl uppercase tracking-widest border-2 border-dashed border-border/50 m-8 rounded-2xl w-[calc(100%-4rem)] h-[calc(100%-4rem)] flex items-center justify-center">
                  NO IMAGE
                </div>
              )}
            </div>
          </FadeIn>

          {/* Details */}
          <div className="w-full lg:w-1/2 flex flex-col pt-4 lg:pt-10">
            <FadeIn delay={0.08}>
              {product.category && (
                <span className="text-primary font-medium tracking-wider text-sm uppercase mb-3 block">{product.category.name}</span>
              )}
              <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight mb-4">{product.name}</h1>
            </FadeIn>

            <FadeIn delay={0.16}>
              <div className="text-3xl font-bold text-foreground mb-6">{formatPHP(product.price)}</div>
            </FadeIn>

            <FadeIn delay={0.24}>
              <p className="text-muted-foreground text-lg leading-relaxed mb-8 border-b border-border pb-8">{product.description}</p>
            </FadeIn>

            {/* Vendor info */}
            {product.vendor && (
              <FadeIn delay={0.32}>
                <Link href={`/shop?vendor=${encodeURIComponent(product.vendor.shopName)}`}>
                  <div className="flex items-center gap-3 mb-6 p-3 rounded-xl border border-border bg-secondary/30 hover:border-primary/30 transition-colors cursor-pointer">
                    <div className="w-9 h-9 rounded-lg bg-background border border-border overflow-hidden flex items-center justify-center shrink-0">
                      {product.vendor.logoUrl ? (
                        <img src={product.vendor.logoUrl} className="w-full h-full object-cover" alt={product.vendor.shopName} />
                      ) : <Store className="w-4 h-4 text-muted-foreground" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{product.vendor.shopName}</p>
                      <p className="text-xs text-muted-foreground">View shop</p>
                    </div>
                  </div>
                </Link>
              </FadeIn>
            )}

            <FadeIn delay={0.40}>
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Package className="w-5 h-5 text-primary" />
                  <span>{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <ShieldCheck className="w-5 h-5 text-primary" />
                  <span>Quality Guaranteed</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <RefreshCw className="w-5 h-5 text-primary" />
                  <span>14-Day Returns</span>
                </div>
              </div>
            </FadeIn>

            <FadeIn delay={0.48}>
              <div className="flex flex-col sm:flex-row gap-4 mt-auto">
                <div className="flex items-center border border-border rounded-xl bg-card p-1 w-fit">
                  <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="w-10 h-10 flex items-center justify-center text-foreground hover:bg-secondary rounded-lg transition-colors">-</button>
                  <span className="w-12 text-center font-medium">{quantity}</span>
                  <button onClick={() => setQuantity(Math.min(product.stock, quantity + 1))} className="w-10 h-10 flex items-center justify-center text-foreground hover:bg-secondary rounded-lg transition-colors">+</button>
                </div>
                <Button size="lg" className="flex-1 h-14 rounded-xl text-lg font-semibold shadow-lg shadow-primary/10" onClick={handleAddToCart} disabled={product.stock === 0} data-testid="button-add-to-cart">
                  <ShoppingCart className="w-5 h-5 mr-2" />
                  {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
                </Button>
              </div>
            </FadeIn>
          </div>
        </div>

        {/* Reviews */}
        <div className="border-t border-border pt-16">
          <FadeInViewport>
            <h2 className="font-display text-3xl font-bold mb-2">Customer Reviews</h2>
            {totalReviews > 0 && <p className="text-muted-foreground mb-10">{totalReviews} review{totalReviews !== 1 ? 's' : ''}</p>}
          </FadeInViewport>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            <div className="lg:col-span-2 space-y-6">
              {reviewsLoading ? (
                <div className="space-y-4">
                  {[1, 2].map(i => <div key={i} className="h-28 bg-secondary rounded-2xl animate-pulse" />)}
                </div>
              ) : reviews.length > 0 ? (
                <>
                  <FadeInStaggerViewport className="space-y-6">
                    {reviews.map((review: any) => (
                      <FadeInItem key={review.id}>
                        <div className="bg-card border border-border/50 p-6 rounded-2xl" data-testid={`review-${review.id}`}>
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <span className="font-semibold block mb-1">{review.user?.username}</span>
                              <div className="flex gap-1 text-primary">
                                {[...Array(5)].map((_, i) => (
                                  <Star key={i} className={`w-4 h-4 ${i < review.rating ? "fill-primary" : "text-muted opacity-30"}`} />
                                ))}
                              </div>
                            </div>
                            <span className="text-xs text-muted-foreground">{new Date(review.createdAt).toLocaleDateString()}</span>
                          </div>
                          <p className="text-muted-foreground">{review.comment}</p>
                        </div>
                      </FadeInItem>
                    ))}
                  </FadeInStaggerViewport>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <FadeInViewport>
                      <div className="flex items-center justify-center gap-3 pt-4">
                        <Button variant="outline" size="sm" disabled={reviewPage === 1} onClick={() => setReviewPage(p => p - 1)} data-testid="button-reviews-prev">
                          <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <span className="text-sm text-muted-foreground">Page {reviewPage} of {totalPages}</span>
                        <Button variant="outline" size="sm" disabled={reviewPage === totalPages} onClick={() => setReviewPage(p => p + 1)} data-testid="button-reviews-next">
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </div>
                    </FadeInViewport>
                  )}
                </>
              ) : (
                <FadeInViewport>
                  <div className="text-center py-12 text-muted-foreground">
                    <Star className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>No reviews yet. Purchase this product to leave a review!</p>
                  </div>
                </FadeInViewport>
              )}
            </div>

            <FadeInViewport delay={0.15}>
              <div className="bg-card border border-border p-6 rounded-2xl h-fit">
                <h3 className="font-display font-semibold text-xl mb-4">Write a Review</h3>
              {!user ? (
                <div className="text-center py-6">
                  <p className="text-muted-foreground mb-4">Please log in to leave a review.</p>
                  <Button variant="outline" className="w-full" onClick={() => window.location.href = '/login'}>Sign In</Button>
                </div>
              ) : alreadyReviewed ? (
                <div className="text-center py-6">
                  <Star className="w-8 h-8 mx-auto mb-2 text-primary fill-primary" />
                  <p className="text-sm text-muted-foreground">You've already reviewed this product.</p>
                </div>
              ) : !canReview ? (
                <div className="text-center py-6">
                  <Package className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Only buyers with a delivered order of this product can leave a review.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Rating</label>
                    <div className="flex gap-2">
                      {[1,2,3,4,5].map(star => (
                        <button key={star} onClick={() => setReviewRating(star)} className="focus:outline-none" data-testid={`star-${star}`}>
                          <Star className={`w-6 h-6 ${star <= reviewRating ? "fill-primary text-primary" : "text-muted"}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Comment</label>
                    <Textarea placeholder="Share your thoughts..." className="bg-background border-border min-h-[100px]" value={reviewComment} onChange={e => setReviewComment(e.target.value)} data-testid="input-review-comment" />
                  </div>
                  <Button className="w-full" onClick={submitReview} disabled={createReview.isPending || !reviewComment.trim()} data-testid="button-submit-review">
                    {createReview.isPending ? "Submitting..." : "Submit Review"}
                  </Button>
                </div>
              )}
              </div>
            </FadeInViewport>
          </div>
        </div>
      </div>
    </Layout>
  );
}
