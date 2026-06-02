export async function getBlogPosts(body: Record<string, unknown>) {
  return createApiClient()('/Blog/GetBlogDataSource', {
    method: 'POST',
    body
  })
}

export async function getBlogDetail(params: Record<string, string | number>) {
  return createApiClient()('/Blog/GetBlogDetailsDataSource', {
    method: 'GET',
    query: params
  })
}
