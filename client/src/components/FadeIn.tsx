import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useRef } from "react";

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0 },
};

const fadeLeft = {
  hidden: { opacity: 0, x: 24 },
  show: { opacity: 1, x: 0 },
};

const staggerContainer = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.05,
    },
  },
};

interface FadeInProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  direction?: "up" | "left";
  duration?: number;
}

export function FadeIn({ children, className, delay = 0, direction = "up", duration = 0.45 }: FadeInProps) {
  const variant = direction === "left" ? fadeLeft : fadeUp;
  return (
    <motion.div
      className={className}
      variants={variant}
      initial="hidden"
      animate="show"
      transition={{ duration, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      {children}
    </motion.div>
  );
}

export function FadeInViewport({ children, className, delay = 0, duration = 0.5 }: FadeInProps) {
  return (
    <motion.div
      className={className}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      {children}
    </motion.div>
  );
}

export function FadeInStagger({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

export function FadeInStaggerViewport({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      variants={staggerContainer}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

export function FadeInItem({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={fadeUp} transition={{ ease: [0.25, 0.46, 0.45, 0.94], duration: 0.45 }}>
      {children}
    </motion.div>
  );
}

export function TiltCard({
  children,
  className,
  intensity = 20,
  inverted = false,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  inverted?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 140, damping: 18 });
  const springY = useSpring(y, { stiffness: 140, damping: 18 });

  // Inverted: hovering right makes right side go BACK (away from viewer)
  // Normal:   hovering right makes right side come FORWARD (toward viewer)
  const dir = inverted ? -1 : 1;
  const rotateY = useTransform(springX, [-0.5, 0.5], [-intensity * dir, intensity * dir]);
  const rotateX = useTransform(springY, [-0.5, 0.5], [intensity * dir, -intensity * dir]);

  // Dynamic shadow that shifts opposite to tilt direction (reinforces depth)
  const shadowX = useTransform(springX, [-0.5, 0.5], [12, -12]);
  const shadowY = useTransform(springY, [-0.5, 0.5], [-12, 12]);
  const dropShadow = useTransform(
    [shadowX, shadowY],
    ([sx, sy]: number[]) => `drop-shadow(${sx}px ${sy}px 20px rgba(0,0,0,0.45))`
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  };
  const handleMouseLeave = () => { x.set(0); y.set(0); };

  return (
    // Perspective MUST be on the parent, not the rotating element
    <div
      ref={ref}
      className={className}
      style={{ perspective: '900px', perspectiveOrigin: 'center center' }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
          height: '100%',
          filter: dropShadow,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
