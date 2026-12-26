/**
 * Jano Health - Multi-Site Evidence Packet Service (V24)
 * Packet generation is disabled until independently verified multi-site evidence and a real signing service exist.
 */
import { MultiSiteEvidencePacket } from '../../domain/v24MultiSiteEvidenceTypes';

export class MultiSiteEvidencePacketService {
  public async getPacket(_packetId: string): Promise<MultiSiteEvidencePacket | null> {
    return null;
  }

  public async listPackets(_programId: string): Promise<MultiSiteEvidencePacket[]> {
    return [];
  }

  public async generateAndSealPacket(_programId: string): Promise<MultiSiteEvidencePacket> {
    throw new Error('Multi-site evidence packet generation is disabled. No independently verified pilot data or cryptographic signing service is configured.');
  }

  public async verifyPacketSeal(_packetId: string): Promise<boolean> {
    return false;
  }
}

export const multiSiteEvidencePacketService = new MultiSiteEvidencePacketService();
