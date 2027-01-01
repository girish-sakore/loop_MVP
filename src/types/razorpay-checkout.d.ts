export {};

type RazorpaySuccessResponse = {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  name: string;
  description?: string;
  order_id?: string;
  subscription_id?: string;
  recurring?: "0" | "1";
  amount?: string;
  currency?: string;
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: { ondismiss?: () => void };
  prefill?: { email?: string; name?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
};

type RazorpayInstance = {
  open: () => void;
  on: (
    event: "payment.failed",
    cb: (res: {
      error: { description?: string; code?: string; source?: string; step?: string };
    }) => void,
  ) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}