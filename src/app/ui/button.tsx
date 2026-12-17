import {
  Children,
  forwardRef,
  isValidElement,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "./cn";
import { Tooltip } from "./tooltip";
import { buttonClass, type Size, type Variant } from "./button-class";
import { ActionIcon } from "./action-icon";
import { BusyContent } from "./spinner";
import { StableLabel } from "./stable-label";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  static?: boolean;
  // Ícone de ação: padrão é o do rótulo (ui/action-icon.tsx); null desliga.
  icon?: ReactNode;
}

function labelOf(children: ReactNode): string {
  let text = "";
  Children.forEach(children, (child) => {
    if (isValidElement<{ children?: ReactNode }>(child))
      text += ` ${labelOf(child.props.children)}`;
    else if (child?.constructor === String || child?.constructor === Number) text += ` ${child}`;
  });
  return text.trim();
}

function hasOwnIcon(children: ReactNode): boolean {
  let found = false;
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; icon?: ReactNode }>(child)) return;
    if (child.type === BusyContent) {
      if (child.props.icon) found = true;
      else if (hasOwnIcon(child.props.children)) found = true;
    } else if (child.type === StableLabel || child.type === "span") {
      if (hasOwnIcon(child.props.children)) found = true;
    } else found = true;
  });
  return found;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant, size, static: staticProp, className, type, icon, children, title, ...props },
    ref,
  ) => {
    const label = labelOf(children);
    const auto =
      icon === undefined && label && !hasOwnIcon(children) ? (
        <ActionIcon label={label} variant={variant} size={size === "sm" ? 14 : 15} />
      ) : null;
    return (
      <button
        ref={ref}
        type={type ?? "button"}
        title={title ?? (label || undefined)}
        className={buttonClass({ variant, size, static: staticProp, className })}
        {...props}
      >
        {icon ?? auto}
        <span className="inline-flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap [&>svg]:shrink-0">
          {children}
        </span>
      </button>
    );
  },
);
Button.displayName = "Button";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  danger?: boolean;
  static?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, danger, static: staticProp, className, type, ...props }, ref) => (
    <Tooltip content={label}>
      <button
        ref={ref}
        type={type ?? "button"}
        aria-label={label}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 text-muted transition-[background-color,color,scale] duration-200 ease-out [@media(hover:hover)]:hover:bg-surface-2 disabled:pointer-events-none disabled:opacity-50",
          !staticProp && "active:scale-[0.96]",
          danger ? "hover:text-danger" : "hover:text-text",
          className,
        )}
        {...props}
      />
    </Tooltip>
  ),
);
IconButton.displayName = "IconButton";
