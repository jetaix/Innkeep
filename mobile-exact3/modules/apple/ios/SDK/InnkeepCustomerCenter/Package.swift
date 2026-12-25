// swift-tools-version: 6.0
import PackageDescription

// RevenueCat's Customer Center, for the app module beside it (../../Apple.swift). Pinned with the
// app's other Swift dependencies in mobile-exact3/modules/Package.resolved.
let package = Package(
  name: "InnkeepCustomerCenter",
  platforms: [.iOS(.v17)],
  products: [
    .library(name: "InnkeepCustomerCenter", targets: ["InnkeepCustomerCenter"])
  ],
  dependencies: [
    .package(url: "https://github.com/RevenueCat/purchases-ios-spm.git", exact: "5.109.0")
  ],
  targets: [
    .target(
      name: "InnkeepCustomerCenter",
      dependencies: [
        .product(name: "RevenueCat", package: "purchases-ios-spm"),
        .product(name: "RevenueCatUI", package: "purchases-ios-spm"),
      ]
    )
  ]
)
