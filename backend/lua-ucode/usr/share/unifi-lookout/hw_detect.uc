#!/usr/bin/env ucode
// Dynamic hardware & radio detector for JIDU 6101 / 6J01 / 6J11 (MediaTek mt76 & Qualcomm ath11k)
import { connect } from 'ubus';
import { open, lsdir } from 'fs';

function read_file(path) {
	let f = open(path, 'r');
	if (!f) return '';
	let data = trim(f.read('all') ?? '');
	f.close();
	return data;
}

function detect_platform(board) {
	let model = lc(board?.model ?? '');
	let name = lc(board?.board_name ?? '');
	let family = 'generic';
	if (index(model, '6101') >= 0 || index(name, '6101') >= 0) family = 'JIDU-6101';
	else if (index(model, '6j01') >= 0 || index(name, '6j01') >= 0) family = 'JIDU-6J01';
	else if (index(model, '6j11') >= 0 || index(name, '6j11') >= 0) family = 'JIDU-6J11';

	let chipset = 'unknown';
	let driver = 'unknown';
	let devs = lsdir('/sys/module') ?? [];
	if (index(devs, 'ath11k') >= 0 || index(devs, 'ath11k_pci') >= 0) {
		chipset = 'qualcomm';
		driver = 'ath11k';
	} else if (index(devs, 'mt76') >= 0 || index(devs, 'mt7915e') >= 0 || index(devs, 'mt7986') >= 0) {
		chipset = 'mediatek';
		driver = 'mt76';
	}

	return {
		family,
		chipset,
		wireless_driver: driver,
		model: board?.model ?? 'OpenWrt Router',
		board_name: board?.board_name ?? 'unknown',
		kernel: board?.kernel ?? '',
		release: board?.release?.description ?? 'OpenWrt'
	};
}

function detect_ports() {
	let ports = [];
	let netdevs = lsdir('/sys/class/net') ?? [];
	for (let dev in netdevs) {
		if (!match(dev, /^(wan|lan[0-9]+|eth[0-9]+)$/)) continue;
		let oper = read_file(`/sys/class/net/${dev}/operstate`);
		let speed = int(read_file(`/sys/class/net/${dev}/speed`) || 0);
		let duplex = read_file(`/sys/class/net/${dev}/duplex`) || 'unknown';
		let rx = int(read_file(`/sys/class/net/${dev}/statistics/rx_bytes`) || 0);
		let tx = int(read_file(`/sys/class/net/${dev}/statistics/tx_bytes`) || 0);
		push(ports, {
			id: dev,
			role: match(dev, /^wan|^eth0$/) ? 'wan' : 'lan',
			up: oper == 'up',
			speed_mbps: speed > 0 ? speed : 0,
			duplex,
			rx_bytes: rx,
			tx_bytes: tx
		});
	}
	return ports;
}

let ctx = connect();
let board = ctx ? ctx.call('system', 'board') : {};
printf('%J\n', {
	platform: detect_platform(board),
	ports: detect_ports()
});
