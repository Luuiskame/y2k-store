import { Module } from "@medusajs/framework/utils"

import StoreStatsModuleService from "./service"

export const STORE_STATS_MODULE = "storeStats"

export default Module(STORE_STATS_MODULE, {
  service: StoreStatsModuleService,
})
