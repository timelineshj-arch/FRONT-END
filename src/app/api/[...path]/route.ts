import { NextRequest } from "next/server";

const BACKEND_URL = (
  process.env.BACKEND_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5001/api/v1"
).replace(/\/+$/, "");

async function handleProxy(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path } = await params;
    const urlPath = path.join("/");
    const searchParams = request.nextUrl.search;
    const backendUrl = `${BACKEND_URL}/${urlPath}${searchParams}`;

    // Forward client headers server-to-server while stripping hop-by-hop/origin headers
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.delete("origin");
    headers.delete("connection");
    headers.delete("content-length");
    headers.delete("accept-encoding");

    if (!headers.has("x-forwarded-for")) {
      const forwardedFor = request.headers.get("x-real-ip");
      if (forwardedFor) {
        headers.set("x-forwarded-for", forwardedFor);
      }
    }

    const fetchOptions: RequestInit & { duplex?: "half" } = {
      method: request.method,
      headers,
      cache: "no-store",
    };

    // Forward the request body stream directly (JSON and multipart/form-data)
    if (request.method !== "GET" && request.method !== "HEAD" && request.body) {
      fetchOptions.body = request.body;
      fetchOptions.duplex = "half";
    }

    const response = await fetch(backendUrl, fetchOptions);

    const responseHeaders = new Headers(response.headers);
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("content-length");
    responseHeaders.delete("transfer-encoding");
    responseHeaders.delete("connection");

    // Explicitly preserve all Set-Cookie headers (access, refresh, csrf cookies)
    const headersWithSetCookie = response.headers as Headers & {
      getSetCookie?: () => string[];
    };
    if (typeof headersWithSetCookie.getSetCookie === "function") {
      const setCookies = headersWithSetCookie.getSetCookie();
      if (setCookies.length > 0) {
        responseHeaders.delete("set-cookie");
        for (const cookie of setCookies) {
          responseHeaders.append("set-cookie", cookie);
        }
      }
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("API Proxy Error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        message: "Unable to reach backend API service.",
      }),
      {
        status: 502,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
export const OPTIONS = handleProxy;
