import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { StyleSheet, View } from "react-native";
import WebView, { WebViewMessageEvent } from "react-native-webview";
import type { Marker } from "../types";

export interface MapViewHandle {
  setMarkers: (markers: Marker[]) => void;
  focusMarker: (latitude: number, longitude: number) => void;
  setUserLocation: (latitude: number, longitude: number, accuracy: number) => void;
  focusUser: (latitude: number, longitude: number) => void;
}

interface Props {
  markers: Marker[];
  userLocation: { latitude: number; longitude: number; accuracy: number } | null;
  onAddMarker: (latitude: number, longitude: number) => void;
  onOpenMarker: (id: number) => void;
  onMapError: () => void;
}

const html = `<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
html,body,#map{height:100%;width:100%;margin:0;padding:0;background:#eef1ed}
.leaflet-container{font-family:Arial,sans-serif}
.pin{width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#557b68;border:3px solid white;box-shadow:0 2px 9px #20352b55}
.pin:after{content:'';position:absolute;width:8px;height:8px;background:white;border-radius:50%;top:7px;left:7px}
.user-dot{width:18px;height:18px;border:3px solid white;border-radius:50%;background:#4285F4;box-shadow:0 1px 8px #1f4b9155}
.leaflet-control-attribution{font-size:9px}
</style></head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
const map=L.map('map',{zoomControl:false}).setView([20,0],2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
 maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
L.control.zoom({position:'bottomright'}).addTo(map);
const pins=L.layerGroup().addTo(map);
const userLayer=L.layerGroup().addTo(map);
const icon=L.divIcon({className:'',html:'<div class="pin"></div>',iconSize:[28,28],iconAnchor:[14,28]});
const userIcon=L.divIcon({className:'',html:'<div class="user-dot"></div>',iconSize:[18,18],iconAnchor:[9,9]});
window.setMarkers=function(items){
 pins.clearLayers();
 items.forEach(m=>{
  L.marker([m.latitude,m.longitude],{icon}).addTo(pins).on('click',()=>{
   window.ReactNativeWebView.postMessage(JSON.stringify({type:'open-marker',id:m.id}));
  });
 });
};
window.setUserLocation=function(lat,lon,accuracy){
 userLayer.clearLayers();
 if(Number.isFinite(accuracy) && accuracy>0){
  L.circle([lat,lon],{radius:accuracy,color:'#4285F4',weight:1,opacity:.35,fillColor:'#4285F4',fillOpacity:.08}).addTo(userLayer);
 }
 L.marker([lat,lon],{icon:userIcon,interactive:false,zIndexOffset:1000}).addTo(userLayer);
};
window.focusUser=function(lat,lon){map.setView([lat,lon],16,{animate:true});};
window.focusMarker=function(lat,lon){map.setView([lat,lon],15,{animate:true});};
map.on('contextmenu',e=>{
 window.ReactNativeWebView.postMessage(JSON.stringify({type:'add-marker',latitude:e.latlng.lat,longitude:e.latlng.lng}));
});
</script></body></html>`;

export const MapView = forwardRef<MapViewHandle, Props>(function MapView(
  { markers, userLocation, onAddMarker, onOpenMarker, onMapError }, ref
) {
  const web = useRef<WebView>(null);

  const injectUserLocation = (position: Props["userLocation"]) => {
    if (!position) return;
    web.current?.injectJavaScript(
      `window.setUserLocation(${position.latitude},${position.longitude},${position.accuracy}); true;`
    );
  };

  useImperativeHandle(ref, () => ({
    setMarkers: (items) => web.current?.injectJavaScript(`window.setMarkers(${JSON.stringify(items)}); true;`),
    focusMarker: (lat, lon) => web.current?.injectJavaScript(`window.focusMarker(${lat},${lon}); true;`),
    setUserLocation: (lat, lon, accuracy) => web.current?.injectJavaScript(`window.setUserLocation(${lat},${lon},${accuracy}); true;`),
    focusUser: (lat, lon) => web.current?.injectJavaScript(`window.focusUser(${lat},${lon}); true;`)
  }), []);

  useEffect(() => { injectUserLocation(userLocation); }, [userLocation]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data) as {
        type: string; latitude?: number; longitude?: number; id?: number;
      };
      if (data.type === "add-marker" && Number.isFinite(data.latitude) && Number.isFinite(data.longitude)) {
        onAddMarker(data.latitude!, data.longitude!);
      }
      if (data.type === "open-marker" && typeof data.id === "number") onOpenMarker(data.id);
    } catch {
      onMapError();
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        ref={web}
        source={{ html, baseUrl: "https://localhost" }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        onMessage={handleMessage}
        onLoadEnd={() => {
          web.current?.injectJavaScript(`window.setMarkers(${JSON.stringify(markers)}); true;`);
          injectUserLocation(userLocation);
        }}
        onError={onMapError}
        onHttpError={onMapError}
        mixedContentMode="always"
        style={styles.web}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden" },
  web: { flex: 1, backgroundColor: "#eef1ed" }
});
