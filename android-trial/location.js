(() => {
  const geo = navigator.geolocation
  if (!geo || window.deenLocationReady) return false
  window.deenLocationReady = true
  const original = geo.getCurrentPosition.bind(geo)
  function connect(event) {
    if (event.data !== 'deen-location-v1' || !event.ports[0]) return
    window.removeEventListener('message', connect)
    const port = event.ports[0]
    window.addEventListener('deen:backup', event => {
      if (typeof event.detail !== 'string' || document.hidden) return
      port.postMessage('backup:' + event.detail)
      event.preventDefault()
    })
    function cityOption() {
      const unified = !!document.querySelector('[data-deen-navigation="unified"]')
      if (unified !== !!window.deenOpenTool) {
        if (unified) {
          window.deenOpenTool = tool => {
            if (tool === 'alarms' || tool === 'reminders') port.postMessage('open:' + tool)
          }
        } else delete window.deenOpenTool
        window.dispatchEvent(new CustomEvent('deen:tools-ready'))
        port.postMessage(unified ? 'nav:unified' : 'nav:classic')
      }
      const box = document.querySelector('[data-testid="location-prompt"]')
      if (!box || box.querySelector('[data-alarm-city]')) return
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.alarmCity = 'true'
      button.textContent = 'Use saved alarm city'
      button.style.cssText = 'display:block;width:100%;padding:12px 0;font-weight:600;color:#0f766e'
      button.onclick = () => port.postMessage('city')
      box.appendChild(button)
    }
    new MutationObserver(cityOption).observe(document.body, {childList:true,subtree:true})
    cityOption()
    const requests = new Map()
    let next = 0
    port.onmessage = ({ data }) => {
      const fix = JSON.parse(data)
      if (fix.city) {
        requests.clear()
        const values = {
          'deen:place-auto': false,
          'deen:place': {kind:'coords',label:fix.city,lat:fix.lat,lng:fix.lng}
        }
        for (const [key,value] of Object.entries(values)) {
          localStorage.setItem(key,JSON.stringify(value))
          window.dispatchEvent(new CustomEvent('deen:local',{detail:{key,value,source:'android'}}))
        }
        window.location.reload()
        return
      }
      requests.get(fix.id)?.(fix)
    }
    geo.getCurrentPosition = (success, failure, options = {}) => {
      const id = ++next
      const age = Math.min(600000, Math.max(0, options.maximumAge || 0))
      const timeout = Math.min(8000, options.timeout ?? 15000)
      function finish(callback, value) {
        if (!requests.delete(id)) return
        clearTimeout(timer)
        callback?.(value)
        if (value?.code === 3 || value?.code === 2) {
          const box = document.querySelector('[data-testid="location-prompt"]')
          if (box && !box.querySelector('a[href="/prayer"]')) {
            const link = document.createElement('a')
            link.href = '/prayer'
            link.textContent = 'Choose a city in Prayer Times'
            link.style.cssText = 'display:block;padding:12px 0;text-decoration:underline'
            box.appendChild(link)
          }
        }
      }
      const timer = setTimeout(() => finish(failure, {code: 3, message: 'Location timed out'}), timeout)
      requests.set(id, fix => {
        if (fix.age <= age && !document.hidden) finish(success, {
          coords: {latitude: fix.lat, longitude: fix.lng, accuracy: fix.accuracy},
          timestamp: Date.now() - fix.age
        })
      })
      original(pos => finish(success, pos), err => finish(failure, err), {...options, timeout})
      if (age > 0) port.postMessage(String(id))
    }
  }
  window.addEventListener('message', connect)
  return true
})()
