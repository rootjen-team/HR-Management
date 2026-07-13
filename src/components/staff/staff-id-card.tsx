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

const QR_SIZE = 280;
const LOGO_SIZE = Math.round(QR_SIZE * STAFF_QR_LOGO.sizeRatio);
const LOGO_PADDING = Math.round(QR_SIZE * STAFF_QR_LOGO.paddingRatio);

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
        "relative w-[360px] overflow-hidden rounded-[20px] border-2 border-green-200 bg-white shadow-xl shadow-green-900/10",
        className
      )}
    >
      <div
        className="flex flex-col items-center px-6 pb-5 pt-0"
        style={{
          background: "linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%)",
        }}
      >
        <div
          className="flex w-[calc(100%+3rem)] -mx-6 flex-col items-center px-6 pb-3 pt-4"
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
            className="h-7 w-auto brightness-0 invert"
          />
          <p className="mt-2 text-[11px] font-semibold tracking-[0.22em] text-white/90">
            EMPLOYEE ID
          </p>
        </div>

        <div className="relative -mt-1 w-full">
          <div className="mx-auto mt-5 flex w-[280px] flex-col items-center rounded-2xl bg-green-50 p-3 shadow-lg shadow-green-900/10">
            <div className="relative h-[280px] w-[280px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrCode}
                alt={`QR code for ${fullName}`}
                className="h-full w-full rounded-xl"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div
                  className="flex items-center justify-center rounded-xl bg-white"
                  style={{
                    width: LOGO_SIZE + LOGO_PADDING * 2,
                    height: LOGO_SIZE + LOGO_PADDING * 2,
                  }}
                >
                  <Image
                    src="/logo-full.png"
                    alt=""
                    width={LOGO_SIZE}
                    height={LOGO_SIZE}
                    unoptimized
                    className="h-auto w-auto"
                    style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
                  />
                </div>
              </div>
            </div>
            <div className="mt-3 w-full border-t border-green-100 pt-3 text-center">
              <p className="text-lg font-bold uppercase leading-tight tracking-wide text-slate-900">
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
