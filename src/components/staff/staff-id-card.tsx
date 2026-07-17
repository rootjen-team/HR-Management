"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { STAFF_QR_COLORS, STAFF_QR_LOGO } from "@/lib/staff-qr-colors";

export interface StaffIdCardProps {
  fullName: string;
  employeeNo: string;
  designation?: string;
  qrCode: string;
  className?: string;
}

const LOGO_SIZE_RATIO = STAFF_QR_LOGO.sizeRatio;
const LOGO_PADDING_RATIO = STAFF_QR_LOGO.paddingRatio;

export function StaffIdCard({
  fullName,
  employeeNo,
  designation,
  qrCode,
  className,
}: StaffIdCardProps) {
  return (
    <div
      className={cn(
        "relative mx-auto w-full max-w-[360px] rounded-[20px] border-2 border-green-200 bg-white shadow-xl shadow-green-900/10",
        className
      )}
    >
      <div
        className="flex flex-col items-center px-4 pb-5 pt-0 sm:px-6"
        style={{
          background: "linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%)",
        }}
      >
        <div
          className="flex w-full flex-col items-center rounded-t-[18px] px-4 pb-3 pt-4 sm:px-6"
          style={{
            background: `linear-gradient(135deg, #14532d 0%, ${STAFF_QR_COLORS.accent} 55%, #22c55e 100%)`,
          }}
        >
          <Image
            src="/logo-text.png"
            alt="Dine n Me"
            width={160}
            height={32}
            unoptimized
            className="h-7 w-auto max-w-full brightness-0 invert"
          />
          <p className="mt-2 text-[11px] font-semibold tracking-[0.22em] text-white/90">
            EMPLOYEE ID
          </p>
        </div>

        <div className="relative mt-4 w-full">
          <div className="mx-auto flex w-full max-w-[280px] flex-col items-center rounded-2xl bg-green-50 p-3 shadow-lg shadow-green-900/10">
            <div className="relative aspect-square w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrCode}
                alt={`QR code for ${fullName}`}
                className="h-full w-full rounded-xl object-contain"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div
                  className="flex items-center justify-center rounded-xl bg-white"
                  style={{
                    width: `calc(${LOGO_SIZE_RATIO * 100}% + ${LOGO_PADDING_RATIO * 200}%)`,
                    height: `calc(${LOGO_SIZE_RATIO * 100}% + ${LOGO_PADDING_RATIO * 200}%)`,
                    maxWidth: "28%",
                    maxHeight: "28%",
                  }}
                >
                  <Image
                    src="/logo-full.png"
                    alt=""
                    width={64}
                    height={64}
                    unoptimized
                    className="h-auto w-[70%] max-w-[64px]"
                  />
                </div>
              </div>
            </div>
            <div className="mt-3 w-full border-t border-green-100 pt-3 text-center">
              <p className="text-base font-bold uppercase leading-tight tracking-wide text-slate-900 sm:text-lg">
                {fullName}
              </p>
            </div>
          </div>

          <div className="mt-4 text-center">
            <p className="text-sm font-semibold" style={{ color: STAFF_QR_COLORS.accent }}>
              {employeeNo}
            </p>
            {designation && (
              <p className="mt-1 text-xs text-slate-500">{designation}</p>
            )}
          </div>
        </div>

        <div className="mt-5 w-full border-t border-green-100 pt-3 text-center">
          <p className="text-[10px] font-medium tracking-wide text-slate-400">
            Scan for attendance
          </p>
        </div>
      </div>
    </div>
  );
}
