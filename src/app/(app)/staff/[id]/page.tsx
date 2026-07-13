"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Download, Pencil, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { usePermissions } from "@/hooks/use-permissions";
import { StaffIdCard } from "@/components/staff/staff-id-card";
import { downloadStaffIdCard, exportStaffIdCardPng } from "@/lib/staff-id-card-export";
import { isLegacyQrCode } from "@/lib/staff-qr-colors";

interface StaffDetail {
  id: string;
  employeeNo: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  mobile?: string;
  nic?: string;
  gender?: string;
  sectionName?: string;
  designation?: string;
  shiftLabel?: string;
  shiftName?: string;
  status: string;
  notes?: string;
  qrCode?: string;
  createdAt: string;
}

export default function StaffDetailPage() {
  const { can } = usePermissions();
  const params = useParams();
  const id = params.id as string;
  const [staff, setStaff] = useState<StaffDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetch(`/api/staff/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) setStaff(null);
        else setStaff(data);
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!staff?.id) return;
    if (!staff.qrCode || isLegacyQrCode(staff.qrCode)) {
      fetch(`/api/staff/${id}/qr`)
        .then((res) => res.json())
        .then((data) => {
          if (data.qrCode) {
            setStaff((prev) => (prev ? { ...prev, qrCode: data.qrCode } : prev));
          }
        });
    }
  }, [id, staff?.id, staff?.qrCode]);

  const ensureQrCode = async (): Promise<string | null> => {
    if (staff?.qrCode && !isLegacyQrCode(staff.qrCode)) return staff.qrCode;
    const res = await fetch(`/api/staff/${id}/qr`);
    const data = await res.json();
    if (data.qrCode) {
      setStaff((prev) => (prev ? { ...prev, qrCode: data.qrCode } : prev));
      return data.qrCode;
    }
    return null;
  };

  const downloadIdCard = async () => {
    if (!staff) return;
    setDownloading(true);
    try {
      const qrCode = (await ensureQrCode()) ?? staff.qrCode;
      if (!qrCode) return;

      const blob = await exportStaffIdCardPng({
        staffId: staff.id,
        fullName: staff.fullName,
        employeeNo: staff.employeeNo,
        designation: staff.designation || staff.sectionName,
        qrCode,
      });
      downloadStaffIdCard(blob, staff.employeeNo);
    } catch (error) {
      console.error("ID card export failed:", error);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading staff..." />
      </div>
    );
  }
  if (!staff) return <p>Staff not found</p>;

  const displayName =
    staff.firstName && staff.lastName
      ? `${staff.firstName} ${staff.lastName}`
      : staff.fullName;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link href="/staff">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{displayName}</h1>
          <p className="text-muted-foreground">{staff.employeeNo}</p>
        </div>
        {can("staff:edit") && (
          <Link href={`/staff/${id}/edit`}>
            <Button variant="outline">
              <Pencil className="h-4 w-4 mr-2" />
              Edit
            </Button>
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
        <Card>
          <CardHeader>
            <CardTitle>Staff Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Status</span>
              <Badge variant={staff.status === "active" ? "success" : "secondary"}>{staff.status}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Mobile</span>
              <span>{staff.mobile || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">NIC</span>
              <span>{staff.nic || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Gender</span>
              <span className="capitalize">{staff.gender || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Section</span>
              <span>{staff.sectionName || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shift</span>
              <span>{staff.shiftLabel || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created</span>
              <span>{formatDate(staff.createdAt)}</span>
            </div>
            {staff.notes && (
              <div>
                <span className="text-muted-foreground">Notes</span>
                <p className="mt-1">{staff.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-4">
              Employee ID Card
              <Button
                variant="outline"
                size="sm"
                onClick={downloadIdCard}
                disabled={downloading || !staff.qrCode}
              >
                <Download className="h-4 w-4 mr-2" />
                {downloading ? "Exporting..." : "Download"}
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center pb-8">
            {staff.qrCode ? (
              <StaffIdCard
                fullName={staff.fullName}
                employeeNo={staff.employeeNo}
                designation={staff.designation || staff.sectionName}
                qrCode={staff.qrCode}
              />
            ) : (
              <p className="text-muted-foreground">QR code not generated</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
