import { Link } from "wouter";
import { Layout } from "@/components/Layout";
import { useCart } from "@/hooks/use-cart";
import { formatPHP } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Trash2, ArrowRight, ShoppingCart } from "lucide-react";
import { FadeIn, FadeInStagger, FadeInItem } from "@/components/FadeIn";

export default function Cart() {
  const { items, updateQuantity, removeItem, getSubtotal } = useCart();
  const subtotal = getSubtotal();

  if (items.length === 0) {
    return (
      <Layout>
        <FadeIn>
          <div className="max-w-4xl mx-auto px-4 py-32 text-center flex flex-col items-center">
            <div className="w-24 h-24 bg-secondary rounded-full flex items-center justify-center mb-8">
              <ShoppingCart className="w-10 h-10 text-muted-foreground" />
            </div>
            <h1 className="font-display text-4xl font-bold mb-4">Your cart is empty</h1>
            <p className="text-muted-foreground text-lg mb-8">Looks like you haven't added any items yet.</p>
            <Link href="/shop">
              <Button size="lg" className="rounded-xl px-8">Continue Shopping</Button>
            </Link>
          </div>
        </FadeIn>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
        <FadeIn>
          <h1 className="font-display text-4xl font-bold mb-10">Shopping Cart</h1>
        </FadeIn>

        <div className="flex flex-col lg:flex-row gap-12">
          <div className="w-full lg:w-2/3">
            <FadeInStagger>
              <div className="space-y-4">
                {items.map(({ product, quantity }) => (
                  <FadeInItem key={product.id}>
                    <div
                      className="flex gap-6 p-4 bg-card border border-border rounded-2xl items-center"
                      data-testid={`cart-item-${product.id}`}
                    >
                      <div className="w-24 h-24 bg-secondary rounded-xl overflow-hidden shrink-0">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground font-display uppercase font-bold border border-dashed border-border/50">Img</div>
                        )}
                      </div>

                      <div className="flex-1">
                        <Link href={`/product/${product.slug}`} className="font-display font-semibold text-lg hover:text-primary transition-colors block mb-1">
                          {product.name}
                        </Link>
                        <div className="text-muted-foreground text-sm mb-4">{formatPHP(product.price)} each</div>

                        <div className="flex items-center gap-4">
                          <div className="flex items-center border border-border rounded-lg bg-background p-1 w-fit">
                            <button
                              onClick={() => updateQuantity(product.id, Math.max(1, quantity - 1))}
                              className="w-8 h-8 flex items-center justify-center hover:bg-secondary rounded transition-colors"
                              data-testid={`button-qty-dec-${product.id}`}
                            >-</button>
                            <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                            <button
                              onClick={() => updateQuantity(product.id, Math.min(product.stock, quantity + 1))}
                              className="w-8 h-8 flex items-center justify-center hover:bg-secondary rounded transition-colors"
                              data-testid={`button-qty-inc-${product.id}`}
                            >+</button>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-4 shrink-0">
                        <span className="font-bold text-lg">{formatPHP(product.price * quantity)}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeItem(product.id)}
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          data-testid={`button-remove-${product.id}`}
                        >
                          <Trash2 className="w-5 h-5" />
                        </Button>
                      </div>
                    </div>
                  </FadeInItem>
                ))}
              </div>
            </FadeInStagger>
          </div>

          <FadeIn delay={0.2} direction="left" className="w-full lg:w-1/3">
            <div className="bg-card border border-border rounded-3xl p-8 sticky top-28">
              <h2 className="font-display text-2xl font-bold mb-6">Order Summary</h2>

              <div className="space-y-4 mb-8">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatPHP(subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Estimated Shipping</span>
                  <span>Calculated at checkout</span>
                </div>
                <div className="border-t border-border pt-4 flex justify-between font-bold text-xl">
                  <span>Total</span>
                  <span>{formatPHP(subtotal)}</span>
                </div>
              </div>

              <Link href="/checkout" className="block w-full">
                <Button
                  size="lg"
                  className="w-full h-14 rounded-xl text-lg font-semibold flex items-center justify-center gap-2 shadow-lg shadow-primary/10"
                  data-testid="button-proceed-checkout"
                >
                  Proceed to Checkout <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
            </div>
          </FadeIn>
        </div>
      </div>
    </Layout>
  );
}
