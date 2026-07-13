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
  const params = useParams();
  const id = params.id as string;
  const [staff, setStaff] = useState<StaffDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/staff/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) setStaff(null);
        else setStaff(data);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const downloadQR = async () => {
    const res = await fetch(`/api/staff/${id}/qr`);
    const data = await res.json();

    const link = document.createElement("a");
    link.href = data.qrCode;
    link.download = `qr-${data.employeeNo}.png`;
    link.click();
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
    <div className="space-y-6 max-w-3xl">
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
        <Link href={`/staff/${id}/edit`}>
          <Button variant="outline">
            <Pencil className="h-4 w-4 mr-2" />
            Edit
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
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
              <span className="text-muted-foreground">Designation</span>
              <span>{staff.designation || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shift</span>
              <span>{staff.shiftLabel || staff.shiftName || "-"}</span>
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              QR Code
              <Button variant="outline" size="sm" onClick={downloadQR}>
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            {staff.qrCode ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={staff.qrCode} alt="Staff QR Code" className="w-64 h-64" />
            ) : (
              <p className="text-muted-foreground">QR code not generated</p>
            )}
            <p className="text-xs text-muted-foreground mt-4 font-mono">{staff.id}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
