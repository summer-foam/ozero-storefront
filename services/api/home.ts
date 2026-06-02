export async function getHomeData() {
  return createApiClient()('/Home/GetHomeDataSource')
}
