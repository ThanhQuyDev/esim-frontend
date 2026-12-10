"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { PaymentResultDict } from "./translations";

interface OrderInfoCardProps {
  orderNumber: string;
  transactionNo: string;
  amount: number;
  t: PaymentResultDict;
}

export function OrderInfoCard({ orderNumber, transactionNo, amount, t }: OrderInfoCardProps) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(orderNumber).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );
  };
  const formatAmount = (val: number) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(val);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 mb-6 shadow-sm">
      <div className="space-y-3">
        {orderNumber && (
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-base sm:text-sm text-gray-500">{t.orderId}</span>
            {/* With a copy button beside the code (vande-0612 #046 C31). */}
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="text-base sm:text-sm font-mono font-medium text-gray-900 break-all">{orderNumber}</span>
              <button
                type="button"
                onClick={copy}
                data-testid="copy-order-number"
                aria-label={copied ? t.copied : `${t.copy} ${t.orderId}`}
                title={copied ? t.copied : t.copy}
                className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-md text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </span>
          </div>
        )}
        {transactionNo && (
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-base sm:text-sm text-gray-500">{t.transactionNo}</span>
            <span className="text-base sm:text-sm font-mono font-medium text-gray-900">{transactionNo}</span>
          </div>
        )}
        {amount > 0 && (
          <div className="flex justify-between items-center py-2">
            <span className="text-base sm:text-sm text-gray-500">{t.amount}</span>
            <span className="text-base sm:text-sm font-medium text-gray-900">{formatAmount(amount)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
