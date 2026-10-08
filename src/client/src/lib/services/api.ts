import type { ApiResponse, PaginatedResponse } from '@/shared/types';
import { subscriptionStore, SUBSCRIPTION_ERROR_CODES } from '$lib/stores/subscription.store';

interface ApiConfig {
  baseURL: string;
  timeout?: number;
  headers?: Record<string, string>;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: any;
  params?: Record<string, any>;
  signal?: AbortSignal;
}

class ApiError extends Error {
  constructor(
    public statusCode: number,
    public data: any,
    message?: string
  ) {
    super(message || `API request failed with status ${statusCode}`);
    this.name = 'ApiError';
  }
}

export class ApiService {
  private config: ApiConfig;
  
  constructor(config?: Partial<ApiConfig>) {
    this.config = {
      baseURL: '/api',
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
      ...config,
    };
  }
  
  /**
   * Make HTTP request
   */
  async request<T = any>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const {
      method = 'GET',
      headers = {},
      body,
      params,
      signal,
    } = options;
    
    // Build URL with query parameters
    const url = new URL(`${this.config.baseURL}${endpoint}`, window.location.origin);
    
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (Array.isArray(value)) {
            value.forEach(v => url.searchParams.append(`${key}[]`, v));
          } else {
            url.searchParams.append(key, String(value));
          }
        }
      });
    }
    
    // Merge headers
    const requestHeaders: Record<string, string> = {
      ...this.config.headers,
      ...headers,
    };
    
    // Prepare request body
    let requestBody: string | FormData | null = null;
    
    if (body instanceof FormData) {
      requestBody = body;
      // Don't set Content-Type for FormData - browser will set it with boundary
      delete requestHeaders['Content-Type'];
    } else if (body !== undefined && body !== null) {
      requestBody = JSON.stringify(body);
    }
    
    // Create timeout controller
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);
    
    try {
      const response = await fetch(url.toString(), {
        method,
        headers: requestHeaders,
        body: requestBody,
        credentials: 'include',
        signal: signal || controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      // Handle response
      const contentType = response.headers.get('content-type');
      let responseData;
      
      if (contentType?.includes('application/json')) {
        responseData = await response.json();
      } else if (contentType?.includes('text/')) {
        responseData = await response.text();
      } else if (contentType?.includes('application/pdf') || contentType?.includes('application/vnd.openxmlformats')) {
        responseData = await response.blob();
      } else {
        responseData = await response.text();
      }
      
      if (!response.ok) {
        // Blocked by subscription status → refresh it so the layout shows the banner / block page.
        if (SUBSCRIPTION_ERROR_CODES.includes(responseData?.code)) subscriptionStore.load();
        throw new ApiError(
          response.status,
          responseData,
          typeof responseData === 'object' ? responseData.error : `Request failed with status ${response.status}`
        );
      }
      
      return responseData;
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError') {
        throw new ApiError(408, null, 'Request timeout');
      }
      
      if (error instanceof ApiError) {
        throw error;
      }
      
      throw new ApiError(0, null, error.message || 'Network error');
    }
  }
  
  /**
   * GET request
   */
  async get<T = any>(
    endpoint: string,
    params?: Record<string, any>,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'GET',
      params,
      ...options,
    });
  }
  
  /**
   * POST request
   */
  async post<T = any>(
    endpoint: string,
    body?: any,
    options?: Omit<RequestOptions, 'method'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body,
      ...options,
    });
  }
  
  /**
   * PUT request
   */
  async put<T = any>(
    endpoint: string,
    body?: any,
    options?: Omit<RequestOptions, 'method'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body,
      ...options,
    });
  }
  
  /**
   * DELETE request
   */
  async delete<T = any>(
    endpoint: string,
    options?: Omit<RequestOptions, 'method'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
      ...options,
    });
  }
  
  /**
   * PATCH request
   */
  async patch<T = any>(
    endpoint: string,
    body?: any,
    options?: Omit<RequestOptions, 'method'>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body,
      ...options,
    });
  }
  
  /**
   * Download file
   */
  async download(
    endpoint: string,
    filename: string,
    params?: Record<string, any>
  ): Promise<void> {
    const response = await fetch(`${this.config.baseURL}${endpoint}?${new URLSearchParams(params)}`, {
      method: 'GET',
      credentials: 'include',
    });
    
    if (!response.ok) {
      throw new ApiError(response.status, null, 'Failed to download file');
    }
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
  
  /**
   * Upload file
   */
  async upload<T = any>(
    endpoint: string,
    file: File,
    options?: {
      fieldName?: string;
      additionalData?: Record<string, any>;
      onProgress?: (progress: number) => void;
    }
  ): Promise<T> {
    const formData = new FormData();
    formData.append(options?.fieldName || 'file', file);
    
    if (options?.additionalData) {
      Object.entries(options.additionalData).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }
    
    return this.request<T>(endpoint, {
      method: 'POST',
      body: formData,
      headers: {}, // Let browser set Content-Type with boundary
    });
  }
  
  /**
   * Get paginated data
   */
  async getPaginated<T = any>(
    endpoint: string,
    params?: {
      page?: number;
      limit?: number;
      [key: string]: any;
    }
  ): Promise<PaginatedResponse<T>> {
    return this.get<PaginatedResponse<T>>(endpoint, params);
  }
  
  /**
   * Batch requests
   */
  async batch<T = any>(requests: Array<() => Promise<T>>): Promise<T[]> {
    return Promise.all(requests.map(fn => fn()));
  }
}

// Create default API instance
export const api = new ApiService();

// Export helper for API responses
export async function handleApiResponse<T = any>(
  promise: Promise<ApiResponse<T>>
): Promise<{ data?: T; error?: string }> {
  try {
    const response = await promise;
    
    if (!response.success) {
      return { error: response.error || 'Request failed' };
    }
    
    return { data: response.data };
  } catch (error: any) {
    if (error instanceof ApiError) {
      return { error: error.data?.error || error.message };
    }
    return { error: error.message || 'Network error' };
  }
}

// Export types
export type { ApiError, RequestOptions };