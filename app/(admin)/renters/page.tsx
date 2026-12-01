"use client";
import { marketingPreferenceControl } from "@/lib/marketingPreference";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Download, Lock } from "lucide-react";
import { apiClient } from "@/lib/apiClient";

type Renter = {
  _id: string;
  userId: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  totalListings: number;
  isBlocked?: boolean;
  registrationType?: string;
  marketing_emails?: "Active" | "Unsubscribed";
  marketing_unsubscribed_source?: "Admin" | "Renter" | null;
  referralInfo?: {
    registrationType?: string;
    referredByAgentId?: string | null;
    referredByAdminId?: string | null;
    referredByAgent?: {
      referredBy?: string;
      referrerName?: string;
      referrerEmail?: string;
    } | null;
  };
  createdAt: string;
  registrationDate?: string | null;
};

type Pagination = {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  hasNext: boolean;
  hasPrev: boolean;
  nextPage: number | null;
  prevPage: number | null;
  slNo: number;
};

type RentersResponse = {
  success: boolean;
  message: string;
  data: Renter[];
  pagination: Pagination;
  timestamp: string;
};

type RenterExcelResponse = {
  success: boolean;
  message: string;
  data: {
    downloadUrl?: {
      url: string;
      key: string;
    };
  };
};

export default function RenterManagement() {
  const router = useRouter();
  const [renters, setRenters] = useState<Renter[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "failed">("idle");
  const [error, setError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<
    "idle" | "loading" | "failed"
  >("idle");
  const [exportError, setExportError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [marketingPending, setMarketingPending] = useState<string | null>(null);
  const [marketingError, setMarketingError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const limit = 10;

  const downloadFile = (url: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = "";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    let isMounted = true;

    const fetchRenters = async () => {
      try {
        setStatus("loading");
        setError(null);

        const response = await apiClient.get<RentersResponse>(
          "/renter/admin/renters",
          {
            params: { page, limit, ...(search.trim() ? { search: search.trim() } : {}) },
          },
        );

        if (!isMounted) return;
        setRenters(response.data.data);
        setPagination(response.data.pagination);
        setStatus("idle");
      } catch (err) {
        if (!isMounted) return;
        setRenters([]);
        setPagination(null);
        setStatus("failed");
        setError(
          err instanceof Error ? err.message : "Unable to load renters.",
        );
      }
    };

    fetchRenters();

    return () => {
      isMounted = false;
    };
  }, [page, search]);

  const handleExport = async () => {
    try {
      setExportStatus("loading");
      setExportError(null);

      const response = await apiClient.get<RenterExcelResponse>(
        "/renter/admin/excel-download",
      );

      const downloadUrl = response.data.data?.downloadUrl?.url;
      if (!downloadUrl) {
        throw new Error("Download URL not available.");
      }

      downloadFile(downloadUrl);
      setExportStatus("idle");
    } catch (err) {
      setExportStatus("failed");
      setExportError(
        err instanceof Error ? err.message : "Unable to export renters.",
      );
    }
  };

  const isExporting = exportStatus === "loading";

  const updateMarketing = async (renter: Renter, active: boolean) => {
    setMarketingPending(renter._id);
    setMarketingError(null);
    try {
      const action = active ? "marketing-reactivate" : "marketing-unsubscribe";
      await apiClient.post(`/renter/admin/renters/${renter._id}/${action}`);
      setRenters((current) => current.map((item) => item._id === renter._id
        ? { ...item, marketing_emails: active ? "Active" : "Unsubscribed", marketing_unsubscribed_source: active ? null : "Admin" }
        : item));
    } catch {
      setMarketingError("Unable to update marketing email preferences. Refresh the list and try again.");
    } finally {
      setMarketingPending(null);
    }
  };

  const totalItems = pagination?.totalItems ?? renters.length;
  const itemsPerPage = pagination?.itemsPerPage ?? limit;
  const currentPage = pagination?.currentPage ?? page;
  const totalPages = pagination?.totalPages
    ? Math.max(1, pagination.totalPages)
    : Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const hasPrev = pagination?.hasPrev ?? currentPage > 1;
  const hasNext = pagination?.hasNext ?? currentPage < totalPages;
  const prevPage =
    pagination?.prevPage ?? (hasPrev ? Math.max(1, currentPage - 1) : null);
  const nextPage = pagination?.nextPage ?? (hasNext ? currentPage + 1 : null);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [];
    const total = totalPages;
    const current = currentPage;
    const windowSize = 5;
    const start = Math.max(1, current - Math.floor(windowSize / 2));
    const end = Math.min(total, start + windowSize - 1);
    const adjustedStart = Math.max(1, end - windowSize + 1);
    return Array.from(
      { length: end - adjustedStart + 1 },
      (_, i) => adjustedStart + i,
    );
  }, [currentPage, totalPages]);

  const startIndex = currentPage > 1 ? (currentPage - 1) * itemsPerPage : 0;

  const formatReferralName = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 0) return fullName;
    const firstInitial = parts[0][0]?.toUpperCase() ?? "";
    const lastName = parts.length > 1 ? parts[parts.length - 1] : parts[0];
    return `${firstInitial}.${lastName}`;
  };

  const formatRegistrationDate = (value?: string | null) => {
    if (!value) return "Unavailable";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleDateString();
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-white rounded-2xl shadow-sm p-6 flex justify-between items-center">
        <h1 className="text-3xl font-bold text-[#0B0B2C]">Renter Management</h1>

        <button
          onClick={handleExport}
          disabled={isExporting}
          className={`flex items-center gap-2 text-white text-sm font-medium px-5 py-2.5 rounded-2xl transition ${
            isExporting
              ? "bg-blue-300 cursor-not-allowed"
              : "bg-blue-500 hover:bg-blue-600"
          }`}
        >
          <Download className="w-4 h-4" />
          {isExporting ? "Exporting..." : "Export Data"}
        </button>
      </div>
      {exportError ? (
        <p className="text-sm text-red-600">{exportError}</p>
      ) : null}
      {marketingError ? <p role="alert" className="text-sm text-red-600">{marketingError}</p> : null}

      <label className="block text-sm font-medium text-[#0B0B2C]">
        Search renters by name or email
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
          className="mt-2 block w-full max-w-md rounded-lg border border-gray-300 bg-white px-3 py-2"
        />
      </label>

      {/* TABLE WRAPPER — scrollable */}
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto overflow-y-auto max-h-[70vh]">
          <table className="min-w-max w-full border-collapse">
            <thead className="bg-blue-200 text-[#0B0B2C]">
              <tr>
                {["No", "Name", "Email", "Phone", "Referral", "Register Date", "Marketing Emails", "Actions"].map(
                  (h) => (
                    <th
                      key={h}
                      className="text-left text-sm font-semibold py-3 px-6 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>

            <tbody>
              {status === "loading" ? (
                <tr>
                  <td colSpan={8} className="py-6 px-6 text-sm text-gray-500">
                    Loading renters...
                  </td>
                </tr>
              ) : status === "failed" ? (
                <tr>
                  <td colSpan={8} className="py-6 px-6 text-sm text-red-600" role="alert">
                    {error ?? "Unable to load renters."}
                  </td>
                </tr>
              ) : renters.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 px-6 text-sm text-gray-500">
                    {error ?? "No renters found."}
                  </td>
                </tr>
              ) : (
                renters.map((renter, index) => {
                  const referralType =
                    renter.referralInfo?.registrationType ??
                    renter.registrationType ??
                    "normal";
                  const referralName =
                    referralType === "agent_referral"
                      ? renter.referralInfo?.referredByAgent?.referrerName
                      : referralType === "admin_referral"
                        ? "T. Mor"
                        : "T. Mor";

                  return (
                    <tr
                      key={renter._id}
                      className={`border-b last:border-none transition ${
                        renter.isBlocked
                          ? "border-red-100 bg-red-50 hover:bg-red-100"
                          : "border-gray-200 text-[#0B0B2C] hover:bg-gray-50"
                      }`}
                    >
                      <td className="py-3 px-6 text-sm whitespace-nowrap">
                        {String(startIndex + index + 1).padStart(2, "0")}
                      </td>

                      <td
                        className={`py-3 px-6 text-sm whitespace-nowrap ${
                          renter.isBlocked ? "text-red-700" : ""
                        }`}
                      >
                        {renter.fullName}
                      </td>

                      <td
                        className={`py-3 px-6 text-sm whitespace-nowrap ${
                          renter.isBlocked ? "text-red-700" : ""
                        }`}
                      >
                        {renter.email}
                      </td>

                      <td
                        className={`py-3 px-6 text-sm whitespace-nowrap ${
                          renter.isBlocked ? "text-red-700" : ""
                        }`}
                      >
                        {renter.phoneNumber}
                      </td>

                      <td className="py-3 px-6 text-sm whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full border border-blue-500 text-blue-600 px-2.5 py-0.5 text-xs font-semibold">
                          {formatReferralName(referralName ?? "")}
                        </span>
                      </td>

                      <td className="py-3 px-6 text-sm whitespace-nowrap">
                        {formatRegistrationDate(renter.registrationDate)}
                      </td>

                      <td className="py-3 px-6 whitespace-nowrap">
                        <input
                          type="checkbox"
                          aria-label={`Marketing emails for ${renter.fullName}`}
                          checked={marketingPreferenceControl(renter.marketing_emails, renter.marketing_unsubscribed_source).active}
                          disabled={marketingPending !== null || marketingPreferenceControl(renter.marketing_emails, renter.marketing_unsubscribed_source).locked}
                          onChange={(event) => updateMarketing(renter, event.target.checked)}
                        />
                        {renter.marketing_unsubscribed_source === "Renter" ? <Lock className="ml-2 inline-block h-4 w-4" aria-label="Unsubscribed by renter" /> : null}
                      </td>

                      <td className="py-3 px-6 whitespace-nowrap">
                        <button
                          onClick={() => router.push(`/renters/${renter._id}`)}
                          className="p-2 rounded-full hover:bg-gray-100 transition"
                        >
                          <Eye className="w-4 h-4 text-gray-700" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-blue-100 flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
        <p className="text-sm text-[#0B0B2C] font-medium">
          Showing{" "}
          <span className="text-blue-600 font-semibold">{renters.length}</span>{" "}
          of <span className="text-blue-600 font-semibold">{totalItems}</span>{" "}
          items • Total pages:{" "}
          <span className="text-blue-600 font-semibold">{totalPages}</span>
        </p>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            className="w-9 h-9 rounded-full border border-blue-200 bg-white text-[#0B0B2C] hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
            disabled={!hasPrev || status === "loading"}
            onClick={() => (prevPage ? setPage(prevPage) : null)}
          >
            &lt;
          </button>

          {pageNumbers.map((pageNumber) => {
            const isActive = pageNumber === currentPage;
            return (
              <button
                key={pageNumber}
                className={`w-9 h-9 rounded-full border text-sm font-medium transition ${
                  isActive
                    ? "border-blue-500 bg-blue-500 text-white shadow-sm"
                    : "border-blue-200 bg-white text-[#0B0B2C] hover:bg-blue-50"
                }`}
                disabled={status === "loading"}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </button>
            );
          })}

          <button
            className="w-9 h-9 rounded-full border border-blue-200 bg-white text-[#0B0B2C] hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
            disabled={!hasNext || status === "loading"}
            onClick={() => (nextPage ? setPage(nextPage) : null)}
          >
            &gt;
          </button>
        </div>
      </div>
    </div>
  );
}
