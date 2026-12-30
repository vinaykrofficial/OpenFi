include $(TOPDIR)/rules.mk

PKG_NAME:=unifi-lookout
PKG_VERSION:=0.1.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

include $(INCLUDE_DIR)/package.mk

define Package/unifi-lookout
  SECTION:=luci
  CATEGORY:=LuCI
  TITLE:=UniFi-LookOUT LuCI Replacement (EasyWRT + LOOKOUT-JIDU + A-Z LuCI)
  DEPENDS:=+ucode +lua +luci-lib-jsonc +luci-lib-nixio +rpcd +uhttpd +iw
  PKGARCH:=all
endef

define Build/Compile
endef

define Package/unifi-lookout/install
	$(CP) ../../backend/lua-ucode/etc $(1)/
	$(CP) ../../backend/lua-ucode/usr $(1)/
	$(CP) ../../backend/lua-ucode/www $(1)/
endef

$(eval $(call BuildPackage,unifi-lookout))
